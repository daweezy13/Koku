// Rank a wallet against a token's top traders, from Coingecko's top traders
// list and the wallet's own PnL for that token.
import type { ApiPnlToken, ApiRival } from './api';

export interface RivalRank {
  mint: string;
  symbol: string;
  field: number; // rivals compared against, plus you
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
  const buyers = others.filter((r) => r.avgBuyUsd !== null && r.avgBuyUsd > 0);
  const sortedBuys = buyers.map((r) => r.avgBuyUsd as number).sort((a, b) => a - b);
  const median = sortedBuys.length ? sortedBuys[Math.floor(sortedBuys.length / 2)] : null;
  const best = [...others].sort((a, b) => (b.realizedUsd ?? -Infinity) - (a.realizedUsd ?? -Infinity))[0] ?? null;
  return {
    mint: mine.mint,
    symbol: mine.symbol,
    field: others.length + 1,
    profitRank: myRealized === null ? null : 1 + others.filter((r) => (r.realizedUsd ?? -Infinity) > myRealized).length,
    cheaperThan: myBuy === null ? null : buyers.filter((r) => (r.avgBuyUsd as number) > myBuy).length,
    buyersCompared: buyers.length,
    myRealizedUsd: myRealized,
    myAvgBuyUsd: myBuy,
    best,
    medianAvgBuyUsd: median,
  };
}
