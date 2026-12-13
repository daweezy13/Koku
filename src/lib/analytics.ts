// Pure portfolio maths. No network, no React: everything here is unit tested.
//
// The question Koku answers: "over the last N days, did the mix I hold
// today do better or worse than gold, Bitcoin and the S&P 500, and how much
// risk did it take to get there?" It holds today's quantities fixed and
// replays them against history, so trades inside the window don't move the
// line. Realized and unrealized PnL from actual trades come separately, from
// Coingecko's wallet PnL endpoint.

export type PricePoint = [timestampMs: number, price: number];

export interface Holding {
  key: string; // unique per asset (network:address)
  symbol: string;
  name: string;
  amount: number;
  priceUsd: number | null;
  valueUsd: number | null;
}

export interface DailySeries {
  // UTC date (YYYY-MM-DD) -> value
  [date: string]: number;
}

export interface SeriesStats {
  totalReturnPct: number;
  annualizedVolPct: number;
  maxDrawdownPct: number; // negative number, e.g. -23.4
  sharpe: number | null; // risk-free rate of 0, annualized
  bestDayPct: number;
  worstDayPct: number;
  points: number;
}

export interface Relationship {
  beta: number | null;
  correlation: number | null;
}

const DAY_MS = 86_400_000;
export const TRADING_DAYS = 365; // crypto trades every day

export function toUtcDate(ts: number): string {
  return new Date(ts).toISOString().slice(0, 10);
}

/** Collapse a raw price series to one closing price per UTC day (last point wins). */
export function toDaily(points: PricePoint[]): DailySeries {
  const out: DailySeries = {};
  const sorted = [...points].sort((a, b) => a[0] - b[0]);
  for (const [ts, price] of sorted) {
    if (!Number.isFinite(price) || price <= 0) continue;
    out[toUtcDate(ts)] = price;
  }
  return out;
}

/** Every UTC date from `start` to `end`, inclusive. */
export function dateRange(start: string, end: string): string[] {
  const out: string[] = [];
  let t = Date.parse(start + 'T00:00:00Z');
  const stop = Date.parse(end + 'T00:00:00Z');
  while (t <= stop) {
    out.push(toUtcDate(t));
    t += DAY_MS;
  }
  return out;
}

/**
 * Forward-fill a daily series across `dates`. Leading dates before the first
 * known price stay missing, since filling backward would invent history.
 */
export function forwardFill(series: DailySeries, dates: string[]): (number | null)[] {
  let last: number | null = null;
  return dates.map((d) => {
    if (series[d] !== undefined) last = series[d];
    return last;
  });
}

export interface PortfolioReplay {
  dates: string[];
  values: (number | null)[];
  /** Share of today's USD value whose price history covers the whole window. */
  coveragePct: number;
  /** Assets left out because they have no price history for the window start. */
  excluded: string[];
}

/**
 * Replay today's quantities over history. An asset is included only if it has
 * a price on the window's first day; otherwise its later appearance would show
 * up as a fake jump in value. Excluded assets are reported, not hidden.
 */
export function replayPortfolio(
  holdings: Holding[],
  history: Record<string, DailySeries>,
  dates: string[],
): PortfolioReplay {
  const included: { amount: number; filled: (number | null)[] }[] = [];
  const excluded: string[] = [];
  let coveredUsd = 0;
  let totalUsd = 0;

  for (const h of holdings) {
    const value = h.valueUsd ?? 0;
    totalUsd += value;
    const series = history[h.key];
    const filled = series ? forwardFill(series, dates) : null;
    if (!filled || filled[0] === null) {
      excluded.push(h.symbol);
      continue;
    }
    coveredUsd += value;
    included.push({ amount: h.amount, filled });
  }

  const values = dates.map((_, i) => {
    if (included.length === 0) return null;
    let sum = 0;
    for (const a of included) sum += a.amount * (a.filled[i] as number);
    return sum;
  });

  return {
    dates,
    values,
    coveragePct: totalUsd > 0 ? (coveredUsd / totalUsd) * 100 : 0,
    excluded,
  };
}

/** Rebase a series so its first defined value is 100. */
export function rebase(values: (number | null)[]): (number | null)[] {
  const first = values.find((v) => v !== null && v > 0);
  if (first === undefined || first === null) return values.map(() => null);
  return values.map((v) => (v === null ? null : (v / first) * 100));
}

/** Simple daily returns between consecutive defined values. */
export function dailyReturns(values: (number | null)[]): number[] {
  const out: number[] = [];
  let prev: number | null = null;
  for (const v of values) {
    if (v === null) continue;
    if (prev !== null && prev > 0) out.push(v / prev - 1);
    prev = v;
  }
  return out;
}

function mean(xs: number[]): number {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

function sampleStd(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1));
}

export function maxDrawdown(values: (number | null)[]): number {
  let peak = -Infinity;
  let worst = 0;
  for (const v of values) {
    if (v === null) continue;
    if (v > peak) peak = v;
    const dd = v / peak - 1;
    if (dd < worst) worst = dd;
  }
  return worst * 100;
}

export function seriesStats(values: (number | null)[]): SeriesStats | null {
  const defined = values.filter((v): v is number => v !== null);
  if (defined.length < 2) return null;
  const rets = dailyReturns(values);
  const sd = sampleStd(rets);
  const m = rets.length ? mean(rets) : 0;
  return {
    totalReturnPct: (defined[defined.length - 1] / defined[0] - 1) * 100,
    annualizedVolPct: sd * Math.sqrt(TRADING_DAYS) * 100,
    maxDrawdownPct: maxDrawdown(values),
    sharpe: sd > 0 ? (m / sd) * Math.sqrt(TRADING_DAYS) : null,
    bestDayPct: rets.length ? Math.max(...rets) * 100 : 0,
    worstDayPct: rets.length ? Math.min(...rets) * 100 : 0,
    points: defined.length,
  };
}

/**
 * Beta and correlation of `a` against `b`, using only days where both have a
 * return. Returns nulls when there aren't enough paired days to say anything.
 */
export function relationship(a: (number | null)[], b: (number | null)[]): Relationship {
  const ra: number[] = [];
  const rb: number[] = [];
  for (let i = 1; i < a.length; i++) {
    const a0 = a[i - 1], a1 = a[i], b0 = b[i - 1], b1 = b[i];
    if (a0 === null || a1 === null || b0 === null || b1 === null || a0 <= 0 || b0 <= 0) continue;
    ra.push(a1 / a0 - 1);
    rb.push(b1 / b0 - 1);
  }
  if (ra.length < 5) return { beta: null, correlation: null };
  const ma = mean(ra), mb = mean(rb);
  let cov = 0, va = 0, vb = 0;
  for (let i = 0; i < ra.length; i++) {
    cov += (ra[i] - ma) * (rb[i] - mb);
    va += (ra[i] - ma) ** 2;
    vb += (rb[i] - mb) ** 2;
  }
  return {
    beta: vb > 0 ? cov / vb : null,
    correlation: va > 0 && vb > 0 ? cov / Math.sqrt(va * vb) : null,
  };
}

export interface Concentration {
  topSymbol: string | null;
  topSharePct: number;
  /** Effective number of holdings: 1 / sum of squared weights. */
  effectiveHoldings: number;
  stableSharePct: number;
}

/** Symbols treated as cash. CASH is a dollar stablecoin on Solana. */
export const STABLES = new Set([
  'USDC', 'USDT', 'PYUSD', 'USDS', 'USDG', 'FDUSD', 'DAI', 'USDE', 'USD1', 'EURC', 'CASH', 'USDH', 'AUSD', 'USDP', 'TUSD', 'FRAX', 'USDB',
]);
export const isStable = (symbol: string) => STABLES.has(symbol.toUpperCase());

export function concentration(holdings: Holding[]): Concentration {
  const total = holdings.reduce((a, h) => a + (h.valueUsd ?? 0), 0);
  if (total <= 0) return { topSymbol: null, topSharePct: 0, effectiveHoldings: 0, stableSharePct: 0 };
  let top: Holding | null = null;
  let hhi = 0;
  let stable = 0;
  for (const h of holdings) {
    const w = (h.valueUsd ?? 0) / total;
    hhi += w * w;
    if (!top || (h.valueUsd ?? 0) > (top.valueUsd ?? 0)) top = h;
    if (STABLES.has(h.symbol.toUpperCase())) stable += h.valueUsd ?? 0;
  }
  return {
    topSymbol: top?.symbol ?? null,
    topSharePct: top ? ((top.valueUsd ?? 0) / total) * 100 : 0,
    effectiveHoldings: hhi > 0 ? 1 / hhi : 0,
    stableSharePct: (stable / total) * 100,
  };
}

/** Returns over the window for each asset held, for the "what drove the return" list. */
export function contributions(
  holdings: Holding[],
  history: Record<string, DailySeries>,
  dates: string[],
): { key: string; symbol: string; returnPct: number; contributionUsd: number }[] {
  const out: { key: string; symbol: string; returnPct: number; contributionUsd: number }[] = [];
  for (const h of holdings) {
    const series = history[h.key];
    if (!series) continue;
    const filled = forwardFill(series, dates);
    const start = filled[0];
    const end = filled[filled.length - 1];
    if (start === null || end === null || start <= 0) continue;
    out.push({
      key: h.key,
      symbol: h.symbol,
      returnPct: (end / start - 1) * 100,
      contributionUsd: h.amount * (end - start),
    });
  }
  return out.sort((a, b) => b.contributionUsd - a.contributionUsd);
}
