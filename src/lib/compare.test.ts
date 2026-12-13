import { describe, expect, it } from 'vitest';
import { addError, cleanLabel, compareLine, COMPARE_COLORS, parseEntries } from './compare';

const A = 'FHpcNSe6tb2n15bAdq4BkeYWGyZKFD7yLYrH92ng7wCT';
const B = '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM';
const C = 'DRpbCBMxVnDK7maPM5tGv6MvB3v1sRMC86PZ8okm21hy';
const D = '5Q544fKrFoe6tsEbD7S8EmxGTJYAKtTVhAW5Q5pge4j1';

describe('compare', () => {
  it('rejects bad, own, duplicate and extra wallets', () => {
    expect(addError('nope', [], A)).toMatch(/Solana/);
    expect(addError(A, [], A)).toMatch(/looking at/);
    expect(addError(B, [{ address: B, label: 'x' }], A)).toMatch(/already/);
    const three = [B, C, D].map((address) => ({ address, label: 'x' }));
    expect(addError('7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU', three, A)).toMatch(/Up to 3/);
    expect(addError(` ${B} `, [], A)).toBeNull();
  });

  it('falls back to a short address for an empty name', () => {
    expect(cleanLabel('   ', A)).toBe('FHpc…7wCT');
    expect(cleanLabel('  Mike   C ', A)).toBe('Mike C');
  });

  it('drops junk and duplicates from the saved list', () => {
    expect(parseEntries([{ address: B, label: '' }, { address: B, label: 'dup' }, { address: 'bad' }, 'x', null]))
      .toEqual([{ address: B, label: cleanLabel('', B) }]);
    expect(parseEntries('nope')).toEqual([]);
  });

  it('replays a compared wallet and rebases it to 100', () => {
    const dates = ['2026-12-01', '2026-12-02', '2026-12-03'];
    const holdings = [
      { key: 'coin:a', symbol: 'A', name: 'A', amount: 2, priceUsd: 15, valueUsd: 30 },
      { key: 'coin:b', symbol: 'B', name: 'B', amount: 1, priceUsd: 10, valueUsd: 10 },
    ];
    const history = { 'coin:a': { '2026-12-01': 10, '2026-12-02': 12, '2026-12-03': 15 } };
    const line = compareLine({ address: B, label: 'Friend' }, 1, holdings, history, dates);
    expect(line.id).toBe('cmp1');
    expect(line.color).toBe(COMPARE_COLORS[1]);
    expect(line.values).toEqual([100, 120, 150]);
    expect(line.stats?.totalReturnPct).toBeCloseTo(50);
    expect(line.coveragePct).toBe(75);
    expect(line.excluded).toEqual(['B']);
  });
});
