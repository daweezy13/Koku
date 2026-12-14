// The paper hands report: for every token you sold, what the sale got you,
// what the same tokens are worth today, and what they would have fetched at
// the highest daily price after you sold. Plus an exit ladder: what you would
// have ended with by selling set slices at set multiples of your entry price.
// Pure functions, so they are easy to test.

export interface Fill {
  t: number; // unix seconds
  amount: number;
  priceUsd: number;
  usd: number;
  tx: string;
}

export interface RegretToken {
  mint: string;
  symbol: string;
  name: string;
  buys: Fill[];
  sells: Fill[];
  /** Daily [unix seconds, high, close], oldest first. */
  series: [number, number, number][];
  priceNow: number | null;
}

export interface Rung {
  mult: number; // sell when price reaches mult x your average entry
  frac: number; // share of the position sold at that rung, 0..1
}

export const LADDERS: { id: string; label: string; rungs: Rung[] }[] = [
  { id: 'cautious', label: 'Cautious · 1.5x 2x 3x', rungs: [{ mult: 1.5, frac: 0.25 }, { mult: 2, frac: 0.25 }, { mult: 3, frac: 0.25 }] },
  { id: 'balanced', label: 'Balanced · 2x 5x 10x', rungs: [{ mult: 2, frac: 0.25 }, { mult: 5, frac: 0.25 }, { mult: 10, frac: 0.25 }] },
  { id: 'degen', label: 'Degen · 5x 10x 25x', rungs: [{ mult: 5, frac: 0.25 }, { mult: 10, frac: 0.25 }, { mult: 25, frac: 0.25 }] },
];

export interface SaleVerdict {
  mint: string;
  symbol: string;
  name: string;
  soldAmount: number;
  proceedsUsd: number;
  /** The sold tokens valued at today's price. */
  ifHeldUsd: number | null;
  /** Each sale valued at the highest daily price after it. */
  atTopUsd: number | null;
  /** ifHeld - proceeds. Positive: selling cost you. Negative: selling saved you. */
  holdDeltaUsd: number | null;
  /** atTop - proceeds, never negative. */
  topMissedUsd: number | null;
  firstSale: number;
  lastSale: number;
}

export interface LadderResult {
  mint: string;
  symbol: string;
  entryUsd: number;
  boughtAmount: number;
  ladderUsd: number;
  actualUsd: number;
  /** ladder - actual. Positive: the ladder would have done better. */
  edgeUsd: number;
  hits: { mult: number; at: number | null }[];
  peakMult: number;
}

const DAY = 86400;
const dayOf = (t: number) => Math.floor(t / DAY);

/**
 * Highest daily high from the day after a moment on. The sale's own day is
 * left out, because its high may have come before the sale.
 */
export function peakAfter(series: [number, number, number][], t: number): number | null {
  const from = (dayOf(t) + 1) * DAY;
  let max: number | null = null;
  for (const [ts, high] of series) {
    if (ts < from) continue;
    if (max === null || high > max) max = high;
  }
  return max;
}

/**
 * Nets buys against sells within each UTC day, so a bot's buy-and-sell round
 * trips don't count as exits or entries. A day that sold more than it bought
 * yields one net sell at that day's average sell price; a day that bought
 * more yields one net buy at its average buy price.
 */
export function netFills(tok: Pick<RegretToken, 'buys' | 'sells'>): { buys: Fill[]; sells: Fill[] } {
  const days = new Map<number, { b: Fill[]; s: Fill[] }>();
  const at = (t: number) => {
    const d = dayOf(t);
    let x = days.get(d);
    if (!x) days.set(d, (x = { b: [], s: [] }));
    return x;
  };
  for (const f of tok.buys) at(f.t).b.push(f);
  for (const f of tok.sells) at(f.t).s.push(f);
  const buys: Fill[] = [];
  const sells: Fill[] = [];
  for (const d of [...days.keys()].sort((a, b) => a - b)) {
    const { b, s } = days.get(d)!;
    const bAmt = b.reduce((a, f) => a + f.amount, 0);
    const sAmt = s.reduce((a, f) => a + f.amount, 0);
    const net = sAmt - bAmt;
    if (net > sAmt * 1e-6 && s.length) {
      const px = s.reduce((a, f) => a + f.usd, 0) / sAmt;
      sells.push({ t: s[s.length - 1].t, amount: net, priceUsd: px, usd: net * px, tx: s[s.length - 1].tx });
    } else if (-net > bAmt * 1e-6 && b.length) {
      const px = b.reduce((a, f) => a + f.usd, 0) / bAmt;
      buys.push({ t: b[0].t, amount: -net, priceUsd: px, usd: -net * px, tx: b[0].tx });
    }
  }
  return { buys, sells };
}

/**
 * Caps net sells at what the wallet could have held from these swaps: net
 * buys in the window plus what it holds today. Used when the trade feed is a
 * sample, so a sell whose buy fell outside the sample isn't counted as an exit.
 */
export function capSells(sells: Fill[], boughtAmount: number, heldNow: number): Fill[] {
  let room = boughtAmount + heldNow;
  const out: Fill[] = [];
  for (const f of sells) {
    if (room <= 0) break;
    const amount = Math.min(f.amount, room);
    room -= amount;
    out.push({ ...f, amount, usd: amount * f.priceUsd });
  }
  return out;
}

export function saleVerdict(tok: RegretToken, opts: { capped?: boolean; heldNow?: number } = {}): SaleVerdict | null {
  const net = netFills(tok);
  const bought = net.buys.reduce((s, f) => s + f.amount, 0);
  const sells = opts.capped ? capSells(net.sells, bought, opts.heldNow ?? 0) : net.sells;
  if (!sells.length) return null;
  const soldAmount = sells.reduce((s, f) => s + f.amount, 0);
  const proceedsUsd = sells.reduce((s, f) => s + f.usd, 0);
  if (proceedsUsd < 1) return null;
  const ifHeldUsd = tok.priceNow !== null ? soldAmount * tok.priceNow : null;

  let atTopUsd: number | null = null;
  if (tok.series.length) {
    atTopUsd = 0;
    for (const f of sells) {
      const peak = peakAfter(tok.series, f.t);
      atTopUsd += f.amount * Math.max(peak ?? f.priceUsd, f.priceUsd);
    }
  }
  return {
    mint: tok.mint,
    symbol: tok.symbol,
    name: tok.name,
    soldAmount,
    proceedsUsd,
    ifHeldUsd,
    atTopUsd,
    holdDeltaUsd: ifHeldUsd !== null ? ifHeldUsd - proceedsUsd : null,
    topMissedUsd: atTopUsd !== null ? Math.max(0, atTopUsd - proceedsUsd) : null,
    firstSale: sells[0].t,
    lastSale: sells[sells.length - 1].t,
  };
}

/**
 * Exit ladder. Takes everything bought in the window at its average entry,
 * sells each rung's slice the first day the daily high reaches the rung's
 * price, and holds what is left at today's price. "Actual" is what you really
 * did with the same number of tokens: your sells after the first buy, up to
 * the amount bought, plus what you still hold of them today.
 */
export function ladder(tok: RegretToken, rungs: Rung[], heldNowAmount: number): LadderResult | null {
  const net = netFills(tok);
  if (!net.buys.length || !tok.series.length || tok.priceNow === null) return null;
  const boughtAmount = net.buys.reduce((s, f) => s + f.amount, 0);
  const boughtUsd = net.buys.reduce((s, f) => s + f.usd, 0);
  if (boughtAmount <= 0 || boughtUsd < 1) return null;
  const entryUsd = boughtUsd / boughtAmount;
  const start = net.buys[0].t;
  // Rungs only count from the day after the last buy: before then, some of
  // the tokens weren't bought yet, and the buy day's high may precede the buy.
  const lastBuyDay = dayOf(net.buys[net.buys.length - 1].t) * DAY;

  const hits = rungs.map((r) => ({ mult: r.mult, at: null as number | null }));
  let peak = 0;
  for (const [ts, high] of tok.series) {
    if (ts <= lastBuyDay) continue;
    peak = Math.max(peak, high);
    rungs.forEach((r, i) => {
      if (hits[i].at === null && high >= r.mult * entryUsd) hits[i].at = ts;
    });
  }

  // No daily price after the last buy: the plan never had a day to act on.
  if (peak <= 0) return null;

  let ladderUsd = 0;
  let sold = 0;
  rungs.forEach((r, i) => {
    if (hits[i].at !== null) {
      ladderUsd += r.frac * boughtAmount * r.mult * entryUsd;
      sold += r.frac * boughtAmount;
    }
  });
  ladderUsd += (boughtAmount - sold) * tok.priceNow;

  // What you actually did with the same tokens: the first boughtAmount of
  // your net sells after the first buy, then what you still hold of them.
  const after = capSells(net.sells.filter((f) => f.t >= start), boughtAmount, 0);
  const soldAmt = after.reduce((s, f) => s + f.amount, 0);
  const keptAmt = Math.min(heldNowAmount, Math.max(0, boughtAmount - soldAmt));
  const actualUsd = after.reduce((s, f) => s + f.usd, 0) + keptAmt * tok.priceNow;
  // In a sampled wallet, the sells of these tokens may fall outside the
  // sample. If we can't place most of what was bought, the comparison would
  // flatter the plan, so leave the coin out.
  if (soldAmt + keptAmt < boughtAmount * 0.5) return null;

  return {
    mint: tok.mint,
    symbol: tok.symbol,
    entryUsd,
    boughtAmount,
    ladderUsd,
    actualUsd,
    edgeUsd: ladderUsd - actualUsd,
    hits,
    peakMult: peak / entryUsd,
  };
}

export interface RegretSummary {
  verdicts: SaleVerdict[];
  costUsd: number; // sum of positive holdDelta: selling too early
  savedUsd: number; // sum of negative holdDelta, as a positive number: good exits
  topMissedUsd: number;
  proceedsUsd: number;
  earlyCount: number;
  goodCount: number;
  noPriceCount: number;
}

export function summarize(
  tokens: RegretToken[],
  opts: { capped?: boolean; heldNow?: Map<string, number> } = {},
): RegretSummary {
  const verdicts = tokens
    .map((t) => saleVerdict(t, { capped: opts.capped, heldNow: opts.heldNow?.get(t.mint) ?? 0 }))
    .filter((v): v is SaleVerdict => v !== null)
    .sort((a, b) => Math.abs(b.holdDeltaUsd ?? 0) - Math.abs(a.holdDeltaUsd ?? 0));
  let costUsd = 0;
  let savedUsd = 0;
  let topMissedUsd = 0;
  let proceedsUsd = 0;
  let earlyCount = 0;
  let goodCount = 0;
  let noPriceCount = 0;
  for (const v of verdicts) {
    proceedsUsd += v.proceedsUsd;
    topMissedUsd += v.topMissedUsd ?? 0;
    if (v.holdDeltaUsd === null) {
      noPriceCount++;
      continue;
    }
    if (v.holdDeltaUsd > 0) {
      costUsd += v.holdDeltaUsd;
      earlyCount++;
    } else {
      savedUsd += -v.holdDeltaUsd;
      goodCount++;
    }
  }
  return { verdicts, costUsd, savedUsd, topMissedUsd, proceedsUsd, earlyCount, goodCount, noPriceCount };
}
