import { describe, expect, it } from 'vitest';
import { addWallet, initials, parseProfile } from './profile';

const A = 'FHpcNSe6tb2n15bAdq4BkeYWGyZKFD7yLYrH92ng7wCT';
const B = 'So11111111111111111111111111111111111111112';

describe('parseProfile', () => {
  it('rejects junk and nameless profiles', () => {
    expect(parseProfile(null)).toBeNull();
    expect(parseProfile('x')).toBeNull();
    expect(parseProfile({ name: '   ', wallets: [] })).toBeNull();
  });
  it('drops bad and duplicate wallets, fills labels and the window', () => {
    const p = parseProfile({ name: ' Dave ', wallets: [{ address: A, label: 'Main' }, { address: A }, { address: 'nope' }, { address: B }], days: 7 });
    expect(p?.name).toBe('Dave');
    expect(p?.wallets).toEqual([{ address: A, label: 'Main' }, { address: B, label: 'Wallet 2' }]);
    expect(p?.days).toBe(90);
  });
});

describe('addWallet and initials', () => {
  it('adds once with a default label', () => {
    const p = parseProfile({ name: 'Dave', wallets: [] })!;
    const q = addWallet(addWallet(p, A), A);
    expect(q.wallets).toEqual([{ address: A, label: 'Wallet 1' }]);
  });
  it('makes initials', () => {
    expect(initials('dave wennersbusch')).toBe('DW');
    expect(initials('koku')).toBe('K');
  });
});
