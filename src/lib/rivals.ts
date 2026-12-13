// Rank a wallet against a token's top traders, from Coingecko's top traders
// list and the wallet's own PnL for that token.
import type { ApiPnlToken, ApiRival } from './api';

export interface RivalRank {
  mint: string;
  symbol: string;
  field: number; // rivals compared against, plus you
  /** Traders on Coingecko's list for this coin (up to 50), you included if you're on it. */
  listSize: number;
  /** You're on Coingecko's list, or your profit beats someone on it. */
  inTop: boolean;
  /** Top traders left out of the entry-price comparison for a buy price far from the rest. */
  outliers: number;
  /** 1 = best realized profit of everyone in the field. */
  profitRank: number | null;
  /** How many top traders paid more per token than you did. */
  cheaperThan: number | null;
  buyersCompared: number;
  myRealizedUsd: number | null;
  myAvgBuyUsd: number | null;
  best: ApiRival | null;
  medianAvgBuyUsd: number | null;
}

export function rankAgainst(me: string, mine: ApiPnlToken, rivals: ApiRival[]): RivalRank {
  const others = rivals.filter((r) => r.address !== me);
  const myRealized = mine.realizedUsd;
  const myBuy = mine.avgBuyUsd && mine.avgBuyUsd > 0 ? mine.avgBuyUsd : null;
  const priced = others.filter((r) => r.avgBuyUsd !== null && r.avgBuyUsd > 0);
  const median = medianOf(priced.map((r) => r.avgBuyUsd as number));
  // Coingecko sometimes reports an average buy price far from the coin's range
  // (e.g. $148 on a $0.09 token). Leave out anything over 10x from the median.
  const buyers = median === null ? priced : priced.filter((r) => {
    const x = r.avgBuyUsd as number;
    return x <= median * 10 && x >= median / 10;
  });
  const onList = rivals.some((r) => r.address === me);
  const profitRank = myRealized === null ? null : 1 + others.filter((r) => (r.realizedUsd ?? -Infinity) > myRealized).length;
  const best = [...others].sort((a, b) => (b.realizedUsd ?? -Infinity) - (a.realizedUsd ?? -Infinity))[0] ?? null;
  return {
    mint: mine.mint,
    symbol: mine.symbol,
    field: others.length + 1,
    listSize: rivals.length,
    inTop: profitRank !== null && (onList || profitRank <= others.length),
    outliers: priced.length - buyers.length,
    profitRank,
    cheaperThan: myBuy === null ? null : buyers.filter((r) => (r.avgBuyUsd as number) > myBuy).length,
    buyersCompared: buyers.length,
    myRealizedUsd: myRealized,
    myAvgBuyUsd: myBuy,
    best,
    // Median of the traders actually compared, so it agrees with cheaperThan.
    medianAvgBuyUsd: medianOf(buyers.map((r) => r.avgBuyUsd as number)),
  };
}

function medianOf(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
