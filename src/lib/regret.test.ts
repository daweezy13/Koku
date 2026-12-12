import { describe, expect, it } from 'vitest';
import { ladder, peakAfter, saleVerdict, summarize, type RegretToken } from './regret';

const D = 86400;
const fill = (t: number, amount: number, priceUsd: number) => ({ t, amount, priceUsd, usd: amount * priceUsd, tx: `tx${t}` });

// Price path: 1, 2, 6, 3, 4 on days 0..4 (high = close for simplicity).
const series: [number, number, number][] = [1, 2, 6, 3, 4].map((p, i) => [i * D, p, p]);

const tok = (over: Partial<RegretToken> = {}): RegretToken => ({
  mint: 'MINT',
  symbol: 'MEME',
  name: 'Meme',
  buys: [fill(0, 100, 1)],
  sells: [fill(1 * D + 10, 50, 2)],
  series,
  priceNow: 4,
  ...over,
});

describe('peakAfter', () => {
  it('counts the candle the sale happened in and every later one', () => {
    expect(peakAfter(series, 1 * D + 10)).toBe(6);
    expect(peakAfter(series, 3 * D + 10)).toBe(4);
  });
  it('returns null after the last candle', () => {
    expect(peakAfter(series, 10 * D)).toBeNull();
  });
});

describe('saleVerdict', () => {
  it('values the sold tokens today and at the later top', () => {
    const v = saleVerdict(tok())!;
    expect(v.proceedsUsd).toBe(100);
    expect(v.ifHeldUsd).toBe(200);
    expect(v.holdDeltaUsd).toBe(100);
    expect(v.atTopUsd).toBe(300);
    expect(v.topMissedUsd).toBe(200);
  });
  it('is null with no sales', () => {
    expect(saleVerdict(tok({ sells: [] }))).toBeNull();
  });
  it('shows a good exit as a negative delta', () => {
    const v = saleVerdict(tok({ sells: [fill(2 * D + 10, 50, 6)] }))!;
    expect(v.holdDeltaUsd).toBe(50 * 4 - 300);
    expect(v.topMissedUsd).toBe(0);
  });
});

describe('ladder', () => {
  it('sells each slice the first day its multiple is reached and holds the rest', () => {
    const r = ladder(tok(), [{ mult: 2, frac: 0.25 }, { mult: 5, frac: 0.25 }, { mult: 10, frac: 0.25 }], 50)!;
    // 25 at $2 + 25 at $5 + (50 left) at $4 today
    expect(r.ladderUsd).toBe(50 + 125 + 200);
    expect(r.hits.map((h) => h.at !== null)).toEqual([true, true, false]);
    // actual: sold 50 at $2 = 100, still hold 50 at $4 = 200
    expect(r.actualUsd).toBe(300);
    expect(r.edgeUsd).toBe(75);
    expect(r.peakMult).toBe(6);
  });
  it('needs buys and prices', () => {
    expect(ladder(tok({ buys: [] }), [{ mult: 2, frac: 0.5 }], 0)).toBeNull();
    expect(ladder(tok({ priceNow: null }), [{ mult: 2, frac: 0.5 }], 0)).toBeNull();
  });
});

describe('summarize', () => {
  it('splits early sales from good exits', () => {
    const s = summarize([
      tok(),
      tok({ mint: 'B', sells: [fill(2 * D + 10, 50, 6)] }),
      tok({ mint: 'C', sells: [] }),
    ]);
    expect(s.verdicts).toHaveLength(2);
    expect(s.costUsd).toBe(100);
    expect(s.savedUsd).toBe(100);
    expect(s.earlyCount).toBe(1);
    expect(s.goodCount).toBe(1);
  });
});
