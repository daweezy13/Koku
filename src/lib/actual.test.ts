import { describe, expect, it } from 'vitest';
import type { ApiHolding, ApiRegret } from './api';
import { actualReturn } from './actual';

const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const A = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
const B = 'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB';
const START = 1_760_000_000;
const DAY = 86400;

const hold = (mint: string, symbol: string, amount: number, priceUsd: number): ApiHolding => ({
  key: `solana:${mint}`, mint, symbol, name: symbol, amount, priceUsd, valueUsd: amount * priceUsd, change24hPct: null, coinId: null,
});
const regret = (flows: Record<string, [number, number, number]>, extra: Partial<ApiRegret> = {}): ApiRegret => ({
  address: 'x', windowDays: 180, tradeCount: 1, partial: false, tokens: [], errors: {}, fetchedAt: '',
  flows: { '30': flows, '90': flows, '180': flows }, ...extra,
});

describe('actualReturn', () => {
  it('matches holding when there were no swaps', () => {
    const r = actualReturn({
      days: 30, holdings: [hold(A, 'AAA', 10, 2)], regret: regret({}), prices: { [`solana:${A}`]: [1, 1.5, 2] }, startT: START,
    });
    expect(r.ok && r.returnPct).toBeCloseTo(100);
    expect(r.ok && r.swaps).toBe(false);
  });

  it('counts what the wallet held before it swapped', () => {
    // Started with 100 USDC, bought 10 AAA with it, AAA is $15 now.
    const r = actualReturn({
      days: 30,
      holdings: [hold(A, 'AAA', 10, 15)],
      regret: regret({ [USDC]: [-100, START + 5 * DAY, 1], [A]: [10, START + 5 * DAY, 10] }),
      prices: { [`solana:${A}`]: [5, 10, 15] },
      startT: START,
    });
    expect(r.ok && r.returnPct).toBeCloseTo(50);
    expect(r.ok && r.startUsd).toBeCloseTo(100);
  });

  it('prices a coin sold in full from its pool close', () => {
    // Held 50 BBB at $2 at the start, sold them all for 150 USDC.
    const r = actualReturn({
      days: 30,
      holdings: [hold(USDC, 'USDC', 150, 1)],
      regret: regret({ [B]: [-50, START + 10 * DAY, 3], [USDC]: [150, START + 10 * DAY, 1] }, {
        tokens: [{ mint: B, symbol: 'BBB', name: 'BBB', buys: [], sells: [], series: [[START - DAY, 2.2, 2], [START + DAY, 3, 3]], priceNow: 1 }],
      }),
      prices: {},
      startT: START,
    });
    expect(r.ok && r.returnPct).toBeCloseTo(50);
  });

  it('falls back to a first fill near the start', () => {
    const r = actualReturn({
      days: 30,
      holdings: [hold(USDC, 'USDC', 120, 1)],
      regret: regret({ [B]: [-100, START + 2 * DAY, 1], [USDC]: [120, START + 20 * DAY, 1] }),
      prices: {},
      startT: START,
    });
    expect(r.ok && r.returnPct).toBeCloseTo(20);
  });

  it('holds back when a coin it held then has no price', () => {
    const r = actualReturn({
      days: 30,
      holdings: [hold(USDC, 'USDC', 120, 1)],
      regret: regret({ [B]: [-100, START + 20 * DAY, 1], [USDC]: [120, START + 20 * DAY, 1] }),
      prices: {},
      startT: START,
    });
    expect(r).toEqual({ ok: false, reason: 'unpriced' });
  });

  it('holds back when tokens left by transfer', () => {
    const r = actualReturn({
      days: 30,
      holdings: [hold(USDC, 'USDC', 100, 1)],
      regret: regret({ [A]: [500, START + DAY, 1] }),
      prices: { [`solana:${A}`]: [1] },
      startT: START,
    });
    expect(r).toEqual({ ok: false, reason: 'transfers' });
  });

  it('ignores dust left from a full round trip', () => {
    const r = actualReturn({
      days: 30,
      holdings: [hold(USDC, 'USDC', 100, 1), hold(A, 'AAA', 0.0001, 1)],
      regret: regret({ [A]: [0.0001, START + DAY, 1] }),
      prices: { [`solana:${A}`]: [1] },
      startT: START,
    });
    expect(r.ok && r.returnPct).toBeCloseTo(0);
  });

  it('says why when it cannot read every trade or the window is too long', () => {
    const base = { holdings: [hold(USDC, 'USDC', 1, 1)], prices: {}, startT: START };
    expect(actualReturn({ ...base, days: 30, regret: regret({}, { partial: true, flows: null }) })).toEqual({ ok: false, reason: 'partial' });
    expect(actualReturn({ ...base, days: 365, regret: regret({}) })).toEqual({ ok: false, reason: 'year' });
    expect(actualReturn({ ...base, days: 30, regret: null })).toEqual({ ok: false, reason: 'loading' });
  });
});
