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

/** Highest daily high strictly after a moment. */
export function peakAfter(series: [number, number, number][], t: number): number | null {
  let max: number | null = null;
  for (const [ts, high] of series) {
    // A daily candle that opens before t but closes after it still counts, so
    // compare against the end of the candle's day.
    if (ts + 86400 <= t) continue;
    if (max === null || high > max) max = high;
  }
  return max;
}

export function saleVerdict(tok: RegretToken): SaleVerdict | null {
  if (!tok.sells.length) return null;
  const soldAmount = tok.sells.reduce((s, f) => s + f.amount, 0);
  const proceedsUsd = tok.sells.reduce((s, f) => s + f.usd, 0);
  const ifHeldUsd = tok.priceNow !== null ? soldAmount * tok.priceNow : null;

  let atTopUsd: number | null = null;
  if (tok.series.length) {
    atTopUsd = 0;
    for (const f of tok.sells) {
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
    firstSale: tok.sells[0].t,
    lastSale: tok.sells[tok.sells.length - 1].t,
  };
}

/**
 * Exit ladder. Takes everything bought in the window at its average entry,
 * sells each rung's slice the first day the daily high reaches the rung's
 * price, and holds what is left at today's price. "Actual" is what you really
 * sold in the window plus what you still hold of the token today.
 */
export function ladder(tok: RegretToken, rungs: Rung[], heldNowAmount: number): LadderResult | null {
  if (!tok.buys.length || !tok.series.length || tok.priceNow === null) return null;
  const boughtAmount = tok.buys.reduce((s, f) => s + f.amount, 0);
  const boughtUsd = tok.buys.reduce((s, f) => s + f.usd, 0);
  if (boughtAmount <= 0) return null;
  const entryUsd = boughtUsd / boughtAmount;
  const start = tok.buys[0].t;

  const hits = rungs.map((r) => ({ mult: r.mult, at: null as number | null }));
  let peak = 0;
  for (const [ts, high] of tok.series) {
    if (ts + 86400 <= start) continue;
    peak = Math.max(peak, high);
    rungs.forEach((r, i) => {
      if (hits[i].at === null && high >= r.mult * entryUsd) hits[i].at = ts;
    });
  }

  let ladderUsd = 0;
  let sold = 0;
  rungs.forEach((r, i) => {
    if (hits[i].at !== null) {
      ladderUsd += r.frac * boughtAmount * r.mult * entryUsd;
      sold += r.frac * boughtAmount;
    }
  });
  ladderUsd += (boughtAmount - sold) * tok.priceNow;

  const soldInWindow = tok.sells.filter((f) => f.t >= start).reduce((s, f) => s + f.usd, 0);
  const actualUsd = soldInWindow + heldNowAmount * tok.priceNow;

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
}

export function summarize(tokens: RegretToken[]): RegretSummary {
  const verdicts = tokens
    .map(saleVerdict)
    .filter((v): v is SaleVerdict => v !== null)
    .sort((a, b) => Math.abs(b.holdDeltaUsd ?? 0) - Math.abs(a.holdDeltaUsd ?? 0));
  let costUsd = 0;
  let savedUsd = 0;
  let topMissedUsd = 0;
  let proceedsUsd = 0;
  let earlyCount = 0;
  let goodCount = 0;
  for (const v of verdicts) {
    proceedsUsd += v.proceedsUsd;
    topMissedUsd += v.topMissedUsd ?? 0;
    if (v.holdDeltaUsd === null) continue;
    if (v.holdDeltaUsd > 0) {
      costUsd += v.holdDeltaUsd;
      earlyCount++;
    } else {
      savedUsd += -v.holdDeltaUsd;
      goodCount++;
    }
  }
  return { verdicts, costUsd, savedUsd, topMissedUsd, proceedsUsd, earlyCount, goodCount };
}
