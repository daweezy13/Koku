import { COIN_TYPES, type CoinType } from '../../api/_lib/categories';
import { isStable } from './analytics';
import { NATIVE_SOL, WSOL } from './positions';
import { BRAND } from './brand';

export { COIN_TYPES, type CoinType };

/** Types Koku knows without asking: SOL is a layer 1, dollar coins are stablecoins. */
export function localType(h: { mint: string; symbol: string }): CoinType | null {
  if (h.mint === NATIVE_SOL || h.mint === WSOL) return 'l1';
  if (isStable(h.symbol)) return 'stable';
  return null;
}

/** One colour per type, so a type keeps its colour from wallet to wallet. */
export const TYPE_COLORS: Record<CoinType, string> = {
  l1: BRAND.gold400,
  l2: BRAND.sky,
  meme: BRAND.ember,
  ai: BRAND.lilac,
  privacy: BRAND.champagne,
  stable: BRAND.up,
  lst: BRAND.mint,
  defi: BRAND.gold600,
  rwa: BRAND.gold200,
  gaming: BRAND.rose,
  infra: BRAND.slate300,
  other: 'rgba(255,255,255,0.25)',
};

export interface TypeSlice { key: CoinType; label: string; value: number; color: string; count: number }

/** Value held in each type, biggest first, with unknowns last as Other. */
export function typeSlices(positions: { key: string; valueUsd: number }[], typeOf: (key: string) => CoinType | null): TypeSlice[] {
  const by = new Map<CoinType, { value: number; count: number }>();
  for (const p of positions) {
    const t = typeOf(p.key) ?? 'other';
    const cur = by.get(t) ?? { value: 0, count: 0 };
    by.set(t, { value: cur.value + p.valueUsd, count: cur.count + 1 });
  }
  return [...by.entries()]
    .filter(([, v]) => v.value > 0)
    .sort((a, b) => (a[0] === 'other' ? 1 : b[0] === 'other' ? -1 : b[1].value - a[1].value))
    .map(([key, v]) => ({ key, label: COIN_TYPES[key].label, value: v.value, color: TYPE_COLORS[key], count: v.count }));
}
