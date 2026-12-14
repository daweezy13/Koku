import { describe, expect, it } from 'vitest';
import { buildPositions, holdingStart, positionStats, NATIVE_SOL, WSOL } from './positions';
import type { ApiHolding, ApiPnlToken, ApiRegret } from './api';

const fill = (t: number, amount: number, priceUsd = 1) => ({ t, amount, priceUsd, usd: amount * priceUsd, tx: `tx${t}${amount}` });

describe('holdingStart', () => {
  it('starts at the first buy when the wallet never sold out', () => {
    expect(holdingStart([fill(10, 5), fill(20, 5)], [fill(30, 3)])).toEqual({ heldSince: 10, heldBefore: false });
  });
  it('starts again after a full exit', () => {
    expect(holdingStart([fill(10, 5), fill(40, 2)], [fill(30, 5)])).toEqual({ heldSince: 40, heldBefore: false });
  });
  it('flags coins held from before the window when sells outrun buys', () => {
    expect(holdingStart([], [fill(10, 5)])).toEqual({ heldSince: null, heldBefore: true });
    expect(holdingStart([fill(20, 1)], [fill(10, 5)])).toEqual({ heldSince: null, heldBefore: true });
  });
  it('has no start with no fills', () => {
    expect(holdingStart([], [])).toEqual({ heldSince: null, heldBefore: false });
  });
});

const h = (over: Partial<ApiHolding>): ApiHolding => ({
  key: 'k', mint: 'M', symbol: 'TOK', name: 'Token', amount: 10, priceUsd: 2, valueUsd: 20, change24hPct: 1, coinId: null, ...over,
});
const pnl = (over: Partial<ApiPnlToken>): ApiPnlToken => ({
  mint: 'M', symbol: 'TOK', name: 'Token', realizedUsd: 0, unrealizedUsd: 0, avgBuyUsd: null, boughtUsd: null, soldUsd: null, ...over,
});

describe('buildPositions and positionStats', () => {
  const holdings = [
    h({ key: 'sol', mint: NATIVE_SOL, symbol: 'SOL', valueUsd: 500, priceUsd: 100, amount: 5 }),
    h({ key: 'a', mint: 'A', symbol: 'AAA', valueUsd: 300, priceUsd: 3, amount: 100 }),
    h({ key: 'b', mint: 'B', symbol: 'BBB', valueUsd: 200, priceUsd: 1, amount: 200 }),
  ];
  const tokens = [
    pnl({ mint: WSOL, symbol: 'SOL', avgBuyUsd: 80, unrealizedUsd: 100 }),
    pnl({ mint: 'A', symbol: 'AAA', avgBuyUsd: 2, unrealizedUsd: 100 }),
    pnl({ mint: 'B', symbol: 'BBB', avgBuyUsd: 2, unrealizedUsd: -200 }),
  ];
  const regret: ApiRegret = {
    address: 'x', windowDays: 180, tradeCount: 9, partial: false, errors: {}, fetchedAt: '',
    tokens: [
      { mint: 'A', symbol: 'AAA', name: 'A', buys: [fill(100, 100)], sells: [], series: [], priceNow: 3 },
      { mint: 'B', symbol: 'BBB', name: 'B', buys: [fill(50, 300), fill(60, 10)], sells: [fill(70, 110), fill(80, 1)], series: [], priceNow: 1 },
    ],
  };
  const ps = buildPositions(holdings, tokens, regret, [{ key: 'a', returnPct: 12, contributionUsd: 30 }]);

  it('matches SOL to wrapped SOL and marks it as cash', () => {
    expect(ps[0].symbol).toBe('SOL');
    expect(ps[0].cash).toBe(true);
    expect(ps[0].sinceBuyPct).toBeCloseTo(25);
  });
  it('works out return since the average buy, share and window return', () => {
    const a = ps.find((p) => p.key === 'a')!;
    expect(a.sinceBuyPct).toBeCloseTo(50);
    expect(a.sharePct).toBeCloseTo(30);
    expect(a.windowReturnPct).toBe(12);
    expect(a.trades?.heldSince).toBe(100);
  });
  it('sums the stats over positions, leaving SOL out', () => {
    const s = positionStats(ps, regret);
    expect(s.tracked).toBe(2);
    expect(s.inProfit).toBe(1);
    expect(s.best?.symbol).toBe('AAA');
    expect(s.worst?.symbol).toBe('BBB');
    expect(s.tradeCount).toBe(9);
    expect(s.mostTraded).toMatchObject({ symbol: 'BBB', trades: 4 });
    expect(s.longestHeld?.position.symbol).toBe('BBB');
    expect(s.longestHeld?.since).toBe(50);
  });
  it('copes with no PnL and no trades', () => {
    const s = positionStats(buildPositions(holdings, null, null, null), null);
    expect(s).toMatchObject({ tracked: 0, best: null, worst: null, tradeCount: null, mostTraded: null, longestHeld: null });
  });
});

describe('fallbacks when Coingecko has no cost data', () => {
  const holdings = [
    h({ key: 'a', mint: 'A', symbol: 'AAA', valueUsd: 300, priceUsd: 3, amount: 100 }),
    h({ key: 'b', mint: 'B', symbol: 'BBB', valueUsd: 200, priceUsd: 1, amount: 200 }),
  ];
  const regret: ApiRegret = {
    address: 'x', windowDays: 180, tradeCount: 3, partial: false, errors: {}, fetchedAt: '',
    tokens: [
      { mint: 'A', symbol: 'AAA', name: 'A', buys: [fill(10, 50, 1), fill(20, 50, 3)], sells: [], series: [], priceNow: 3 },
      { mint: 'B', symbol: 'BBB', name: 'B', buys: [], sells: [fill(10, 5)], series: [], priceNow: 1 },
    ],
  };
  const movers = [{ key: 'a', returnPct: -10, contributionUsd: -30 }, { key: 'b', returnPct: 25, contributionUsd: 40 }];
  const ps = buildPositions(holdings, [], regret, movers);

  it('averages the buys Koku read when the whole holding was bought in the window', () => {
    expect(ps[0].avgBuyUsd).toBeCloseTo(2);
    expect(ps[0].avgFrom).toBe('trades');
    expect(ps[0].sinceBuyPct).toBeCloseTo(50);
  });
  it('leaves the average out when the coin was held from before the window', () => {
    expect(ps[1].avgBuyUsd).toBeNull();
    expect(ps[1].avgFrom).toBeNull();
  });
  it('ranks by the period return when fewer than two coins have a buy price', () => {
    const s = positionStats(ps, regret);
    expect(s.rankBy).toBe('window');
    expect(s.best?.symbol).toBe('BBB');
    expect(s.worst?.symbol).toBe('AAA');
    expect(s).toMatchObject({ upInWindow: 1, withWindow: 2, tracked: 1, inProfit: 1 });
  });
});

describe('buys found in a sampled wallet', () => {
  const holdings = [h({ key: 'z', mint: 'Z', symbol: 'ZZZ', valueUsd: 400, priceUsd: 4, amount: 100 })];
  const regret: ApiRegret = {
    address: 'x', windowDays: 30, coveredDays: 30, tradeCount: 3, partial: true, errors: {}, fetchedAt: '',
    tokens: [{ mint: 'Z', symbol: 'ZZZ', name: 'Z', buys: [fill(10, 10, 2), fill(20, 30, 3)], sells: [], series: [], priceNow: 4 }],
  } as ApiRegret;
  const [p] = buildPositions(holdings, [], regret, null);

  it('keeps the average buy unknown but shows the average of the buys found', () => {
    expect(p.avgBuyUsd).toBeNull();
    expect(p.foundAvgUsd).toBeCloseTo(2.75);
    expect(p.foundBuys).toBe(2);
    expect(p.sinceFoundPct).toBeCloseTo((4 / 2.75 - 1) * 100);
  });
  it('leaves the buys found out of the stats', () => {
    expect(positionStats([p], regret).tracked).toBe(0);
  });
});
