import { describe, expect, it } from 'vitest';
import { rankAgainst } from './rivals';
import type { ApiPnlToken, ApiRival } from './api';

const r = (address: string, realizedUsd: number, avgBuyUsd: number): ApiRival => ({
  address, label: null, realizedUsd, unrealizedUsd: 0, avgBuyUsd, avgSellUsd: null, boughtUsd: 1, soldUsd: 1,
});
const mine: ApiPnlToken = {
  mint: 'M', symbol: 'MEME', name: 'Meme', realizedUsd: 500, unrealizedUsd: 0, avgBuyUsd: 0.02, boughtUsd: 100, soldUsd: 600,
};

describe('rankAgainst', () => {
  it('ranks profit and entry price against the field, leaving yourself out', () => {
    const rank = rankAgainst('ME', mine, [r('A', 9000, 0.01), r('B', 1000, 0.03), r('C', 100, 0.05), r('ME', 500, 0.02)]);
    expect(rank.field).toBe(4);
    expect(rank.profitRank).toBe(3);
    expect(rank.cheaperThan).toBe(2);
    expect(rank.best?.address).toBe('A');
    expect(rank.medianAvgBuyUsd).toBe(0.03);
    expect(rank.inTop).toBe(true);
    expect(rank.listSize).toBe(4);
  });
  it('drops entry prices far from the median and ranks last place on the list', () => {
    const field = [r('A', 9000, 0.01), r('B', 1000, 0.03), r('C', 100, 0.02), r('D', 50, 148), r('ME', 10, 0.02)];
    const rank = rankAgainst('ME', { ...mine, realizedUsd: 10 }, field);
    expect(rank.outliers).toBe(1);
    expect(rank.buyersCompared).toBe(3);
    expect(rank.medianAvgBuyUsd).toBe(0.02); // median of the 3 compared, not of all 4
    expect(rank.profitRank).toBe(5);
    expect(rank.inTop).toBe(true);
  });
  it('is outside the top when not on the list and beaten by everyone', () => {
    const rank = rankAgainst('ME', { ...mine, realizedUsd: 1 }, [r('A', 9000, 0.01), r('B', 1000, 0.03)]);
    expect(rank.inTop).toBe(false);
  });
});
