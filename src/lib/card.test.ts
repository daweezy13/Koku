import { describe, expect, it } from 'vitest';
import { cardHeadline, cardTree, compactUsd, parseCard, SWAPS } from '../../api/_lib/card';
import { SECTORS } from './benchmarks';

describe('share card', () => {
  it('parses numbers only and clamps them', () => {
    const c = parseCard(new URLSearchParams('d=30&r=12.5&gold=3&btc=abc&spx=-2&ph=1500&x=<script>'))!;
    expect(c.days).toBe(30);
    expect(c.you).toBe(12.5);
    expect(c.edges.map((e) => e.pts)).toEqual([3, null, -2]);
    expect(c.paperHandsUsd).toBe(1500);
    expect(parseCard(new URLSearchParams('d=30'))).toBeNull();
    expect(parseCard(new URLSearchParams('r=1&d=7'))!.days).toBe(90);
  });

  it('builds a tree that says which benchmarks were beaten', () => {
    const tree = JSON.stringify(cardTree(parseCard(new URLSearchParams('r=5&gold=1&btc=-1&spx=2'))!, 'example.app'));
    expect(tree).toContain('Beat gold and the S&P\u00a0500');
    expect(tree).toContain('TRAILED');
    expect(cardHeadline(parseCard(new URLSearchParams('r=-5&gold=-1&btc=-1&spx=-2'))!)).toBe('Trailed all three');
    expect(cardHeadline(parseCard(new URLSearchParams('r=-5&gold=-1&btc=3&spx=-2'))!)).toBe('Lost less than Bitcoin');
    expect(cardHeadline(parseCard(new URLSearchParams('r=-5&gold=2&btc=-3&spx=-2&gx=oil&sx=nope'))!)).toBe('Lost less than oil');
    expect(tree).toContain('Data by');
    expect(tree).toContain('data:image/png;base64');
    expect(compactUsd(-12345)).toBe('$12.3K');
  });

  it('knows every reference the app can swap in', () => {
    for (const sector of SECTORS) {
      const swaps = Object.fromEntries(sector.options.slice(1).map((o) => [o.ref, { label: o.label, inSentence: o.inSentence }]));
      expect(SWAPS[sector.slot]).toEqual(swaps);
    }
  });
});
