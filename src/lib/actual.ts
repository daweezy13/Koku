import type { ApiHolding, ApiRegret } from './api';
import { isStable } from './analytics';
import { tradeMint } from './positions';

// The actual return over a window, trades included. Swaps only move value
// between the wallet's own assets, so the wallet at the start of the window
// is today's holdings with every swap since then undone:
//   amount then = amount now - bought since + sold since
// priced at the start of the window. Actual return = value now / value then - 1.
// It can't see deposits or withdrawals, so it's only shown when the trades
// account for the wallet cleanly.

const STABLE_MINTS = new Set([
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', // USDC
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', // USDT
  'USD1ttGY1N17NEEHLmELoaybftRBUSErhqYiQzvEmuB', // USD1
  '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo', // PYUSD
]);
const NEAR_START = 7 * 86400; // a first fill this close to the start stands in for the start price
const MAX_UNPRICED = 0.05; // share of the starting value Koku may fail to price
const MAX_MISSING = 0.05; // share of the starting value that seems to have left by transfer

export type ActualReason = 'loading' | 'year' | 'partial' | 'transfers' | 'unpriced' | 'empty';

export type Actual =
  | {
      ok: true;
      returnPct: number;
      startUsd: number;
      endUsd: number;
      swaps: boolean;
    }
  | { ok: false; reason: ActualReason };

export interface ActualInput {
  days: number;
  holdings: ApiHolding[];
  regret: ApiRegret | null;
  /** Daily price of each holding over the window, by holding key, oldest first. */
  prices: Record<string, (number | null)[]>;
  /** Unix seconds of the window's first day, 00:00 UTC. */
  startT: number;
}

export function actualReturn({ days, holdings, regret, prices, startT }: ActualInput): Actual {
  if (!regret) return { ok: false, reason: 'loading' };
  if (days > regret.windowDays) return { ok: false, reason: 'year' };
  if (regret.partial || !regret.flows) return { ok: false, reason: 'partial' };
  const flows = regret.flows[String(days)];
  if (!flows) return { ok: false, reason: 'year' };

  interface Asset {
    now: number;
    priceNow: number | null;
    start: number | null; // price at the window's start
    hint: number | null; // any price, to size what Koku couldn't price
  }
  const assets = new Map<string, Asset>();
  let endUsd = 0;
  for (const h of holdings) {
    const m = tradeMint(h.mint);
    const first = prices[h.key]?.find((v) => v !== null) ?? null;
    const startFromHistory = prices[h.key]?.[0] ?? null;
    const stable = isStable(h.symbol) || STABLE_MINTS.has(m);
    const a = assets.get(m) ?? { now: 0, priceNow: h.priceUsd, start: null, hint: null };
    a.now += h.amount;
    a.start = stable ? 1 : startFromHistory ?? a.start;
    a.hint = h.priceUsd ?? first ?? a.hint;
    assets.set(m, a);
    endUsd += h.valueUsd ?? 0;
  }
  if (endUsd <= 0) return { ok: false, reason: 'empty' };

  // Daily closes from the pools the wallet traded in.
  const series = new Map(regret.tokens.map((t) => [t.mint, t.series]));
  const closeAt = (mint: string) => {
    const s = series.get(mint);
    if (!s?.length) return null;
    let best: [number, number, number] | null = null;
    for (const p of s) {
      if (p[0] <= startT) best = p;
      else break;
    }
    // Only trust a close from within a few days before the start.
    return best && startT - best[0] <= 3 * 86400 ? best[2] : null;
  };

  let startUsd = 0;
  let unpricedUsd = 0;
  let missingUsd = 0;
  const mints = new Set([...assets.keys(), ...Object.keys(flows)]);
  for (const m of mints) {
    const a = assets.get(m);
    const f = flows[m];
    const net = f?.[0] ?? 0;
    const nowAmt = a?.now ?? 0;
    let then = nowAmt - net;
    // Rounding and fees leave dust behind a token that was bought and sold in full.
    const scale = Math.max(Math.abs(nowAmt), Math.abs(net), 1e-12);
    if (Math.abs(then) < scale * 0.01) then = 0;
    if (then === 0) continue;

    let px: number | null = a?.start ?? null;
    if (px === null && STABLE_MINTS.has(m)) px = 1;
    if (px === null) px = closeAt(m);
    if (px === null && f && f[2] > 0 && f[1] - startT <= NEAR_START) px = f[2];
    const sizePx = px ?? (f && f[2] > 0 ? f[2] : null) ?? a?.hint ?? a?.priceNow ?? 0;

    if (then < 0) {
      // More came in by swaps than the wallet holds now or sold: some left by transfer.
      missingUsd += -then * sizePx;
      continue;
    }
    if (px === null) {
      unpricedUsd += then * (a?.priceNow ?? sizePx);
      continue;
    }
    startUsd += then * px;
  }

  const base = startUsd + unpricedUsd;
  if (base <= 0) return { ok: false, reason: 'transfers' };
  if (missingUsd / base > MAX_MISSING) return { ok: false, reason: 'transfers' };
  if (unpricedUsd / base > MAX_UNPRICED) return { ok: false, reason: 'unpriced' };
  // The little Koku couldn't price is counted at its value now, as if flat.
  return {
    ok: true,
    returnPct: (endUsd / base - 1) * 100,
    startUsd: base,
    endUsd,
    swaps: Object.keys(flows).length > 0,
  };
}
