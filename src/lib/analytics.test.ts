import { describe, expect, it } from 'vitest';
import {
  concentration,
  contributions,
  dailyReturns,
  dateRange,
  forwardFill,
  maxDrawdown,
  rebase,
  relationship,
  replayPortfolio,
  seriesStats,
  toDaily,
  type Holding,
} from './analytics';

const ts = (d: string, h = 0) => Date.parse(`${d}T${String(h).padStart(2, '0')}:00:00Z`);

describe('toDaily', () => {
  it('keeps the last price of each UTC day and drops bad prices', () => {
    const daily = toDaily([
      [ts('2026-12-01', 0), 10],
      [ts('2026-12-01', 23), 11],
      [ts('2026-12-02', 0), 0],
      [ts('2026-12-03', 0), 12],
    ]);
    expect(daily).toEqual({ '2026-12-01': 11, '2026-12-03': 12 });
  });
});

describe('dateRange and forwardFill', () => {
  it('fills gaps forward but never backward', () => {
    const dates = dateRange('2026-12-01', '2026-12-04');
    expect(dates).toHaveLength(4);
    expect(forwardFill({ '2026-12-02': 5, '2026-12-04': 7 }, dates)).toEqual([null, 5, 5, 7]);
  });
});

describe('replayPortfolio', () => {
  const dates = dateRange('2026-12-01', '2026-12-03');
  const holdings: Holding[] = [
    { key: 'a', symbol: 'AAA', name: 'A', amount: 2, priceUsd: 15, valueUsd: 30 },
    { key: 'b', symbol: 'BBB', name: 'B', amount: 10, priceUsd: 1, valueUsd: 10 },
    { key: 'c', symbol: 'NEW', name: 'New', amount: 1, priceUsd: 60, valueUsd: 60 },
  ];
  const history = {
    a: { '2026-12-01': 10, '2026-12-02': 12, '2026-12-03': 15 },
    b: { '2026-12-01': 1, '2026-12-03': 1 },
    c: { '2026-12-02': 50, '2026-12-03': 60 }, // listed mid-window
  };

  it('holds quantities fixed and excludes assets with no start price', () => {
    const r = replayPortfolio(holdings, history, dates);
    expect(r.values).toEqual([30, 34, 40]);
    expect(r.excluded).toEqual(['NEW']);
    expect(r.coveragePct).toBeCloseTo(40);
  });
});

describe('return maths', () => {
  it('rebases to 100 from the first defined value', () => {
    expect(rebase([null, 50, 75])).toEqual([null, 100, 150]);
  });

  it('computes daily returns over defined points', () => {
    const r = dailyReturns([100, null, 110, 99]);
    expect(r[0]).toBeCloseTo(0.1);
    expect(r[1]).toBeCloseTo(-0.1);
  });

  it('finds the worst peak-to-trough fall', () => {
    expect(maxDrawdown([100, 120, 90, 130, 104])).toBeCloseTo(-25);
  });

  it('summarizes a series', () => {
    const s = seriesStats([100, 110, 99, 120])!;
    expect(s.totalReturnPct).toBeCloseTo(20);
    expect(s.maxDrawdownPct).toBeCloseTo(-10);
    expect(s.bestDayPct).toBeCloseTo((120 / 99 - 1) * 100);
    expect(s.points).toBe(4);
    expect(seriesStats([100])).toBeNull();
  });
});

describe('relationship', () => {
  it('finds beta 2 and correlation 1 for a levered copy', () => {
    const b = [100, 101, 99, 102, 100, 103, 104];
    const a = [100];
    for (let i = 1; i < b.length; i++) a.push(a[i - 1] * (1 + 2 * (b[i] / b[i - 1] - 1)));
    const r = relationship(a, b);
    expect(r.beta).toBeCloseTo(2);
    expect(r.correlation).toBeCloseTo(1);
  });

  it('declines to answer with too few paired days', () => {
    expect(relationship([1, 2, 3], [1, 2, 3])).toEqual({ beta: null, correlation: null });
  });
});

describe('concentration', () => {
  it('reports top share, effective holdings and stablecoin share', () => {
    const c = concentration([
      { key: '1', symbol: 'SOL', name: 'Solana', amount: 1, priceUsd: 50, valueUsd: 50 },
      { key: '2', symbol: 'USDC', name: 'USD Coin', amount: 50, priceUsd: 1, valueUsd: 50 },
    ]);
    expect(c.topSharePct).toBeCloseTo(50);
    expect(c.effectiveHoldings).toBeCloseTo(2);
    expect(c.stableSharePct).toBeCloseTo(50);
  });
});

describe('contributions', () => {
  it('ranks assets by dollars gained over the window', () => {
    const dates = dateRange('2026-12-01', '2026-12-02');
    const out = contributions(
      [
        { key: 'a', symbol: 'A', name: 'A', amount: 1, priceUsd: 2, valueUsd: 2 },
        { key: 'b', symbol: 'B', name: 'B', amount: 10, priceUsd: 2, valueUsd: 20 },
      ],
      { a: { '2026-12-01': 1, '2026-12-02': 2 }, b: { '2026-12-01': 1, '2026-12-02': 2 } },
      dates,
    );
    expect(out.map((o) => o.symbol)).toEqual(['B', 'A']);
    expect(out[0].contributionUsd).toBeCloseTo(10);
    expect(out[0].returnPct).toBeCloseTo(100);
  });
});
