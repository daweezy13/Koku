import type { ApiHolding, ApiPnlToken, ApiRegret } from './api';
import type { Fill, RegretToken } from './regret';
import { isStable } from './analytics';

export const WSOL = 'So11111111111111111111111111111111111111112';
export const NATIVE_SOL = '11111111111111111111111111111111';
/** Coingecko's PnL and trades list SOL under wrapped SOL. */
export const tradeMint = (mint: string) => (mint === NATIVE_SOL ? WSOL : mint);

export interface PositionTrades {
  buys: number;
  sells: number;
  boughtUsd: number;
  soldUsd: number;
  firstTrade: number | null;
  lastTrade: number | null;
  /** When the current holding started: the first buy after the last time the wallet sold out, in unix seconds. */
  heldSince: number | null;
  /** The wallet sold more in the window than it bought, so it held this coin before the window began. */
  heldBefore: boolean;
}

export interface Position {
  key: string;
  mint: string;
  symbol: string;
  name: string;
  amount: number;
  priceUsd: number | null;
  valueUsd: number;
  sharePct: number;
  change24hPct: number | null;
  /** SOL and stablecoins: what the wallet trades with, not a position it took. */
  cash: boolean;
  avgBuyUsd: number | null;
  sinceBuyPct: number | null;
  unrealizedUsd: number | null;
  realizedUsd: number | null;
  windowReturnPct: number | null;
  windowChangeUsd: number | null;
  trades: PositionTrades | null;
  tok: RegretToken | null;
}

export interface Mover { key: string; returnPct: number; contributionUsd: number }

/** Follows the running balance through the fills to find when the current holding began. */
export function holdingStart(buys: Fill[], sells: Fill[]): { heldSince: number | null; heldBefore: boolean } {
  const fills = [
    ...buys.map((f) => ({ t: f.t, d: f.amount })),
    ...sells.map((f) => ({ t: f.t, d: -f.amount })),
  ].sort((a, b) => a.t - b.t || b.d - a.d);
  const bought = buys.reduce((a, f) => a + f.amount, 0);
  let run = 0;
  let peak = 0;
  let since: number | null = null;
  let before = false;
  for (const f of fills) {
    run += f.d;
    if (f.d > 0) {
      if (since === null) since = f.t;
      peak = Math.max(peak, run);
    } else if (run < -0.01 * Math.max(bought, 1e-12)) {
      // Sold more than it had bought so far: the coins came from before the window.
      before = true;
      since = null;
      run = 0;
      peak = 0;
    } else if (run <= 0.02 * peak) {
      // Sold out (or close to it). A later buy starts a new holding.
      before = false;
      since = null;
      run = Math.max(run, 0);
      peak = 0;
    }
  }
  if (before && since !== null) return { heldSince: null, heldBefore: true };
  return { heldSince: before ? null : since, heldBefore: before };
}

function tradesOf(tok: RegretToken): PositionTrades {
  const all = [...tok.buys, ...tok.sells].map((f) => f.t);
  const { heldSince, heldBefore } = holdingStart(tok.buys, tok.sells);
  return {
    buys: tok.buys.length,
    sells: tok.sells.length,
    boughtUsd: tok.buys.reduce((a, f) => a + f.usd, 0),
    soldUsd: tok.sells.reduce((a, f) => a + f.usd, 0),
    firstTrade: all.length ? Math.min(...all) : null,
    lastTrade: all.length ? Math.max(...all) : null,
    heldSince,
    heldBefore,
  };
}

export function buildPositions(
  holdings: ApiHolding[],
  pnlTokens: ApiPnlToken[] | null,
  regret: ApiRegret | null,
  movers: Mover[] | null,
): Position[] {
  const held = holdings.filter((h) => (h.valueUsd ?? 0) > 0).sort((a, b) => (b.valueUsd ?? 0) - (a.valueUsd ?? 0));
  const total = held.reduce((a, h) => a + (h.valueUsd ?? 0), 0);
  const pnlBy = new Map((pnlTokens ?? []).map((t) => [t.mint, t]));
  const tokBy = new Map((regret?.tokens ?? []).map((t) => [t.mint, t]));
  const moveBy = new Map((movers ?? []).map((m) => [m.key, m]));
  return held.map((h) => {
    const mint = tradeMint(h.mint);
    const p = pnlBy.get(mint);
    const tok = tokBy.get(mint) ?? null;
    const mv = moveBy.get(h.key);
    const avg = p?.avgBuyUsd && p.avgBuyUsd > 0 ? p.avgBuyUsd : null;
    return {
      key: h.key,
      mint: h.mint,
      symbol: h.symbol,
      name: h.name,
      amount: h.amount,
      priceUsd: h.priceUsd,
      valueUsd: h.valueUsd ?? 0,
      sharePct: total > 0 ? ((h.valueUsd ?? 0) / total) * 100 : 0,
      change24hPct: h.change24hPct,
      cash: mint === WSOL || isStable(h.symbol),
      avgBuyUsd: avg,
      sinceBuyPct: avg && h.priceUsd ? (h.priceUsd / avg - 1) * 100 : null,
      unrealizedUsd: p?.unrealizedUsd ?? null,
      realizedUsd: p?.realizedUsd ?? null,
      windowReturnPct: mv?.returnPct ?? null,
      windowChangeUsd: mv?.contributionUsd ?? null,
      trades: tok ? tradesOf(tok) : null,
      tok,
    };
  });
}

export interface PositionStats {
  tracked: number;
  inProfit: number;
  best: Position | null;
  worst: Position | null;
  tradeCount: number | null;
  tradesPartial: boolean;
  mostTraded: { symbol: string; trades: number; volumeUsd: number; key: string | null } | null;
  longestHeld: { position: Position; since: number | null } | null;
}

export function positionStats(positions: Position[], regret: ApiRegret | null): PositionStats {
  const open = positions.filter((p) => !p.cash);
  const withBuy = open.filter((p) => p.sinceBuyPct !== null);
  const ranked = [...withBuy].sort((a, b) => (b.sinceBuyPct ?? 0) - (a.sinceBuyPct ?? 0));
  const best = ranked[0] ?? null;
  const worst = ranked.length > 1 ? ranked[ranked.length - 1] : null;

  let mostTraded: PositionStats['mostTraded'] = null;
  for (const t of regret?.tokens ?? []) {
    if (isStable(t.symbol)) continue;
    const n = t.buys.length + t.sells.length;
    const vol = [...t.buys, ...t.sells].reduce((a, f) => a + f.usd, 0);
    if (!mostTraded || n > mostTraded.trades || (n === mostTraded.trades && vol > mostTraded.volumeUsd)) {
      const pos = positions.find((p) => tradeMint(p.mint) === t.mint);
      mostTraded = { symbol: pos?.symbol ?? t.symbol, trades: n, volumeUsd: vol, key: pos?.key ?? null };
    }
  }

  // Coins held from before the trade window beat any held since a date inside it;
  // among those, the biggest holding is the one people will recognise.
  let longestHeld: PositionStats['longestHeld'] = null;
  const before = open.filter((p) => p.trades?.heldBefore).sort((a, b) => b.valueUsd - a.valueUsd)[0];
  if (before) longestHeld = { position: before, since: null };
  else {
    const dated = open.filter((p) => p.trades?.heldSince != null).sort((a, b) => a.trades!.heldSince! - b.trades!.heldSince!)[0];
    if (dated) longestHeld = { position: dated, since: dated.trades!.heldSince };
  }

  const pnlKnown = open.filter((p) => p.unrealizedUsd !== null);
  return {
    tracked: pnlKnown.length,
    inProfit: pnlKnown.filter((p) => (p.unrealizedUsd ?? 0) > 0).length,
    best,
    worst: worst && worst !== best ? worst : null,
    tradeCount: regret ? regret.tradeCount : null,
    tradesPartial: Boolean(regret?.partial),
    mostTraded: mostTraded && mostTraded.trades > 0 ? mostTraded : null,
    longestHeld,
  };
}
