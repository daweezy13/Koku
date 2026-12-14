import { describe, expect, it } from 'vitest';
import { coinType } from '../../api/_lib/categories';
import { localType, typeSlices } from './coinTypes';
import { NATIVE_SOL, WSOL } from './positions';

describe('coin types', () => {
  it('reads the type from Coingecko categories, most specific first', () => {
    expect(coinType(['Smart Contract Platform', 'Layer 1 (L1)', 'Solana Ecosystem'])).toBe('l1');
    expect(coinType(['Privacy Coins', 'Layer 1 (L1)'])).toBe('privacy');
    expect(coinType(['Meme', 'Solana Meme', 'Pump.fun Ecosystem'])).toBe('meme');
    expect(coinType(['Pump Fun'])).toBe('meme');
    expect(coinType(['AI Agents', 'Meme'])).toBe('ai');
    expect(coinType(['Layer 2 (L2)', 'Ethereum Ecosystem'])).toBe('l2');
    expect(coinType(['Stablecoins', 'USD Stablecoin'])).toBe('stable');
    expect(coinType(['Liquid Staking Tokens', 'Solana Ecosystem'])).toBe('lst');
    expect(coinType(['Decentralized Exchange (DEX)'])).toBe('defi');
    expect(coinType(['Bridged Tokens', 'Wrapped-Tokens'])).toBe('other');
    expect(coinType([])).toBe('other');
  });

  it('knows SOL and dollar coins without asking', () => {
    expect(localType({ mint: NATIVE_SOL, symbol: 'SOL' })).toBe('l1');
    expect(localType({ mint: WSOL, symbol: 'WSOL' })).toBe('l1');
    expect(localType({ mint: 'x', symbol: 'usdc' })).toBe('stable');
    expect(localType({ mint: 'x', symbol: 'BONK' })).toBeNull();
  });

  it('adds up value by type, biggest first, with Other last', () => {
    const types: Record<string, 'l1' | 'meme' | null> = { a: 'l1', b: 'meme', c: 'meme', d: null };
    const slices = typeSlices(
      [{ key: 'a', valueUsd: 50 }, { key: 'b', valueUsd: 30 }, { key: 'c', valueUsd: 40 }, { key: 'd', valueUsd: 500 }],
      (k) => types[k],
    );
    expect(slices.map((s) => [s.key, s.value, s.count])).toEqual([['meme', 70, 2], ['l1', 50, 1], ['other', 500, 1]]);
  });
});
