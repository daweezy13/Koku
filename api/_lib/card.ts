// The share card for X: a 1200x630 picture of a wallet's scorecard. It is
// built from plain element objects (the same shape JSX compiles to), so it
// needs no React on the server. Everything on it comes from the query string
// the app writes, which holds numbers only: no address, no holdings.

import { CG_SYMBOL } from './cgSymbol';
import { verdictLine, verdictShort } from '../../src/lib/wording';

export interface CardInput {
  days: number;
  you: number;
  edges: { id: 'gold' | 'btc' | 'spx'; label: string; inSentence: string; color: string; pts: number | null }[];
  paperHandsUsd: number | null;
}

const WINDOW_LABEL: Record<number, string> = { 30: '30 days', 90: '90 days', 180: '6 months', 365: '12 months' };
// One slot per sector. `x` is the query parameter naming a swapped-in reference.
const EDGES = [
  { id: 'gold', x: 'gx', label: 'Gold', inSentence: 'gold', color: '#e6dab4' },
  { id: 'btc', x: 'bx', label: 'Bitcoin', inSentence: 'Bitcoin', color: '#ff8a4c' },
  { id: 'spx', x: 'sx', label: 'S&P 500', inSentence: 'the S&P\u00a0500', color: '#7fa8ff' },
] as const;

/**
 * The other references a slot can hold, by the code the app puts in the link.
 * Mirrors SECTORS in src/lib/benchmarks.ts (a test keeps the two in step); kept
 * here so the edge function doesn't pull in browser code.
 */
export const SWAPS: Record<(typeof EDGES)[number]['id'], Record<string, { label: string; inSentence: string }>> = {
  gold: { silver: { label: 'Silver', inSentence: 'silver' }, oil: { label: 'Oil', inSentence: 'oil' } },
  btc: { eth: { label: 'Ethereum', inSentence: 'Ethereum' }, sol: { label: 'Solana', inSentence: 'Solana' } },
  spx: {
    ndx: { label: 'Nasdaq', inSentence: 'the Nasdaq' },
    nvda: { label: 'Nvidia', inSentence: 'Nvidia' },
    tsla: { label: 'Tesla', inSentence: 'Tesla' },
  },
};

// Brand palette (docs/BRAND.md).
const UP = '#5ed4a0';
const DOWN = '#ff7b72';
const IVORY = '#f5f1e8';


function num(v: string | null, lo: number, hi: number): number | null {
  if (v === null || v.trim() === '') return null;
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  return Math.min(hi, Math.max(lo, n));
}

export function parseCard(params: URLSearchParams): CardInput | null {
  const you = num(params.get('r'), -100, 1_000_000);
  if (you === null) return null;
  const d = Number(params.get('d'));
  return {
    days: WINDOW_LABEL[d] ? d : 90,
    you,
    edges: EDGES.map((e) => {
      const swap = SWAPS[e.id][params.get(e.x) ?? ''];
      return { id: e.id, color: e.color, label: swap?.label ?? e.label, inSentence: swap?.inSentence ?? e.inSentence, pts: num(params.get(e.id), -1_000_000, 1_000_000) };
    }),
    paperHandsUsd: num(params.get('ph'), -1e12, 1e12),
  };
}

export function windowLabel(days: number): string {
  return WINDOW_LABEL[days] ?? `${days} days`;
}

export function signedPct(n: number, digits = 1): string {
  return `${n >= 0 ? '+' : '−'}${Math.abs(n).toFixed(digits)}%`;
}

export function compactUsd(n: number): string {
  const a = Math.abs(n);
  if (a >= 1e9) return `$${(a / 1e9).toFixed(1)}B`;
  if (a >= 1e6) return `$${(a / 1e6).toFixed(1)}M`;
  if (a >= 1e4) return `$${(a / 1e3).toFixed(1)}K`;
  return `$${Math.round(a).toLocaleString('en-US')}`;
}

type Style = Record<string, string | number>;
interface El { type: string; props: { style?: Style; children?: El | string | (El | string)[] } }

const el = (type: string, style: Style, children?: El['props']['children']): El => ({ type, props: { style, children } });
const div = (style: Style, children?: El['props']['children']) => el('div', { display: 'flex', ...style }, children);
// The rice grain mark, as in public/koku-mark.svg without its tile.
const MARK = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjUuNSAyLjUgNTUgNTUiIHdpZHRoPSI1NSIgaGVpZ2h0PSI1NSI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJmIiB4MT0iMCIgeTE9IjAiIHgyPSIwIiB5Mj0iMSI+PHN0b3Agb2Zmc2V0PSIwIiBzdG9wLWNvbG9yPSIjRkZENzcyIi8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjRjJBMTBGIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9ImMiPjxwYXRoIHRyYW5zZm9ybT0idHJhbnNsYXRlKDMzLjYzIDMwLjU2KSByb3RhdGUoLTQ4KSIgZD0iTS0zMCAwQy0zMC0xMi0xNS0xNSAwLTE1QzE1LTE1IDI2LjQtNS4yNSAzMCAwQzI2LjQgNS4yNSAxNSAxNSAwIDE1Qy0xNSAxNS0zMCAxMi0zMCAwWiIvPjwvY2xpcFBhdGg+PC9kZWZzPjxnIGNsaXAtcGF0aD0idXJsKCNjKSI+PHJlY3QgeD0iOS42NSIgeT0iNyIgd2lkdGg9IjkuMzciIGhlaWdodD0iNTAiIGZpbGw9InVybCgjZikiLz48cGF0aCBkPSJNMTkuMDIgN1Y1N0gxMy44N1oiIGZpbGw9IiNDNTc0MDYiIG9wYWNpdHk9Ii4zIi8+PHJlY3QgeD0iMjEuNDMiIHk9IjciIHdpZHRoPSI5LjM3IiBoZWlnaHQ9IjUwIiBmaWxsPSJ1cmwoI2YpIi8+PHBhdGggZD0iTTMwLjgwIDdWNTdIMjUuNjVaIiBmaWxsPSIjQzU3NDA2IiBvcGFjaXR5PSIuMyIvPjxyZWN0IHg9IjMzLjIiIHk9IjciIHdpZHRoPSI5LjM3IiBoZWlnaHQ9IjUwIiBmaWxsPSJ1cmwoI2YpIi8+PHBhdGggZD0iTTQyLjU3IDdWNTdIMzcuNDJaIiBmaWxsPSIjQzU3NDA2IiBvcGFjaXR5PSIuMyIvPjxyZWN0IHg9IjQ0Ljk3IiB5PSI3IiB3aWR0aD0iOS4zNyIgaGVpZ2h0PSI1MCIgZmlsbD0idXJsKCNmKSIvPjxwYXRoIGQ9Ik01NC4zNCA3VjU3SDQ5LjE5WiIgZmlsbD0iI0M1NzQwNiIgb3BhY2l0eT0iLjMiLz48L2c+PGNpcmNsZSBjeD0iNTYuNSIgY3k9IjUuMiIgcj0iMi40IiBmaWxsPSIjRkZDNTNEIi8+PC9zdmc+';
// The same mark in ink, for the gold card.
const MARK_INK = 'data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjUuNSAyLjUgNTUgNTUiIHdpZHRoPSI1NSIgaGVpZ2h0PSI1NSI+PGRlZnM+PGxpbmVhckdyYWRpZW50IGlkPSJmIiB4MT0iMCIgeTE9IjAiIHgyPSIwIiB5Mj0iMSI+PHN0b3Agb2Zmc2V0PSIwIiBzdG9wLWNvbG9yPSIjMUEyNDM4Ii8+PHN0b3Agb2Zmc2V0PSIxIiBzdG9wLWNvbG9yPSIjMDYwQTEzIi8+PC9saW5lYXJHcmFkaWVudD48Y2xpcFBhdGggaWQ9ImMiPjxwYXRoIHRyYW5zZm9ybT0idHJhbnNsYXRlKDMzLjYzIDMwLjU2KSByb3RhdGUoLTQ4KSIgZD0iTS0zMCAwQy0zMC0xMi0xNS0xNSAwLTE1QzE1LTE1IDI2LjQtNS4yNSAzMCAwQzI2LjQgNS4yNSAxNSAxNSAwIDE1Qy0xNSAxNS0zMCAxMi0zMCAwWiIvPjwvY2xpcFBhdGg+PC9kZWZzPjxnIGNsaXAtcGF0aD0idXJsKCNjKSI+PHJlY3QgeD0iOS42NSIgeT0iNyIgd2lkdGg9IjkuMzciIGhlaWdodD0iNTAiIGZpbGw9InVybCgjZikiLz48cGF0aCBkPSJNMTkuMDIgN1Y1N0gxMy44N1oiIGZpbGw9IiMwMDAiIG9wYWNpdHk9Ii4zIi8+PHJlY3QgeD0iMjEuNDMiIHk9IjciIHdpZHRoPSI5LjM3IiBoZWlnaHQ9IjUwIiBmaWxsPSJ1cmwoI2YpIi8+PHBhdGggZD0iTTMwLjgwIDdWNTdIMjUuNjVaIiBmaWxsPSIjQzU3NDA2IiBvcGFjaXR5PSIuMyIvPjxyZWN0IHg9IjMzLjIiIHk9IjciIHdpZHRoPSI5LjM3IiBoZWlnaHQ9IjUwIiBmaWxsPSJ1cmwoI2YpIi8+PHBhdGggZD0iTTQyLjU3IDdWNTdIMzcuNDJaIiBmaWxsPSIjQzU3NDA2IiBvcGFjaXR5PSIuMyIvPjxyZWN0IHg9IjQ0Ljk3IiB5PSI3IiB3aWR0aD0iOS4zNyIgaGVpZ2h0PSI1MCIgZmlsbD0idXJsKCNmKSIvPjxwYXRoIGQ9Ik01NC4zNCA3VjU3SDQ5LjE5WiIgZmlsbD0iI0M1NzQwNiIgb3BhY2l0eT0iLjMiLz48L2c+PGNpcmNsZSBjeD0iNTYuNSIgY3k9IjUuMiIgcj0iMi40IiBmaWxsPSIjMDYwQTEzIi8+PC9zdmc+';
const img = (src: string, size: number, style: Style = {}): El => ({ type: 'img', props: { src, width: size, height: size, style } } as unknown as El);

// Brand type: Newsreader for the sentence, Geist for words, Geist Mono for numbers.
// Fetched from Google Fonts as TTF subsets holding only the characters used.
export const CARD_FONTS = [
  { name: 'Geist', family: 'Geist', weight: 500 },
  { name: 'Geist', family: 'Geist', weight: 600 },
  { name: 'Geist Mono', family: 'Geist+Mono', weight: 500 },
  { name: 'Newsreader', family: 'Newsreader', weight: 400 },
] as const;

export async function loadCardFonts(text: string): Promise<{ name: string; data: ArrayBuffer; weight: 400 | 500 | 600; style: 'normal' }[]> {
  const chars = encodeURIComponent([...new Set(text)].join(''));
  const loaded = await Promise.all(CARD_FONTS.map(async (f) => {
    try {
      const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${f.family}:wght@${f.weight}&text=${chars}`)).text();
      const src = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
      if (!src) return null;
      const res = await fetch(src);
      if (!res.ok) return null;
      return { name: f.name, data: await res.arrayBuffer(), weight: f.weight, style: 'normal' as const };
    } catch { return null; }
  }));
  return loaded.filter((f): f is NonNullable<typeof f> => f !== null);
}

const split = (c: CardInput) => ({
  ahead: c.edges.filter((e) => e.pts !== null && e.pts > 0).map((e) => e.inSentence),
  behind: c.edges.filter((e) => e.pts !== null && e.pts <= 0).map((e) => e.inSentence),
});
const names = (c: CardInput) => {
  const xs = c.edges.map((e) => e.inSentence);
  return `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
};

export function cardSentence(c: CardInput): string {
  const { ahead, behind } = split(c);
  return verdictLine(c.you, ahead, behind, 'It') || `Measured against ${names(c)}.`;
}

export type CardTheme = 'night' | 'gold';

/** The verdict in a few words: the card's one clear takeaway. */
export function cardHeadline(c: CardInput): string {
  const { ahead, behind } = split(c);
  return verdictShort(c.you, ahead, behind) || `Against ${names(c)}`;
}

// A glossy grain of rice cut by the logo's bar gaps, with its live dot: the
// brand mark drawn as a token, scattered over the card like coins.
function grainToken(theme: CardTheme): string {
  const [hi, mid, lo, slit, glow] = theme === 'gold'
    ? ['#fff4d6', '#f5f1e8', '#d9c9a3', '#c57406', '#fff4d6']
    : ['#fff1c4', '#ffc53d', '#c57406', '#0b1220', '#ffc53d'];
  const g = 'M-30 0C-30-12-15-15 0-15C15-15 26.4-5.25 30 0C26.4 5.25 15 15 0 15C-15 15-30 12-30 0Z';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -50 100 100" width="200" height="200"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hi}"/><stop offset=".45" stop-color="${mid}"/><stop offset="1" stop-color="${lo}"/></linearGradient><radialGradient id="h" cx=".32" cy=".26" r=".42"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><filter id="b" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="7"/></filter><clipPath id="c"><path transform="rotate(-48)" d="${g}"/></clipPath></defs><path transform="rotate(-48)" d="${g}" fill="${glow}" opacity=".5" filter="url(#b)"/><g clip-path="url(#c)"><rect x="-40" y="-40" width="80" height="80" fill="url(#g)"/><path d="M-12.2-40V40H-14.6V-40Z M-0.4-40V40H-2.8V-40Z M11.3-40V40H8.9V-40Z" fill="${slit}" opacity=".85"/><path d="M-14.6-40L-14.6 40L-20 40Z M-2.8-40L-2.8 40L-8 40Z M8.9-40L8.9 40L3.6 40Z M20.7-40L20.7 40L15.4 40Z" fill="${lo}" opacity=".35"/><rect x="-40" y="-40" width="80" height="80" fill="url(#h)"/></g><circle cx="22.9" cy="-25.4" r="2.6" fill="${mid}"/></svg>`;
  return `data:image/svg+xml;base64,${typeof btoa === 'function' ? btoa(svg) : Buffer.from(svg).toString('base64')}`;
}

const SANS = 'Geist';
const MONO = 'Geist Mono';

export function cardTree(c: CardInput, host: string, theme: CardTheme = 'night'): El {
  const gold = theme === 'gold';
  const ink = '#060A13';
  const text = gold ? ink : IVORY;
  const muted = gold ? 'rgba(6,10,19,0.62)' : 'rgba(245,241,232,0.55)';
  const faint = gold ? 'rgba(6,10,19,0.45)' : 'rgba(245,241,232,0.36)';
  const line = gold ? 'rgba(6,10,19,0.14)' : 'rgba(245,241,232,0.10)';
  const up = c.you >= 0;
  const numberFill = gold
    ? 'linear-gradient(180deg, #111a2b 0%, #060a13 100%)'
    : up ? 'linear-gradient(180deg, #fff1c4 0%, #ffc53d 55%, #f2a10f 100%)' : 'linear-gradient(180deg, #ffc2bb 0%, #ff7b72 55%, #e2483f 100%)';
  const glow = gold ? 'rgba(255,248,230,0.75)' : up ? 'rgba(255,197,61,0.26)' : 'rgba(255,123,114,0.22)';
  const token = grainToken(theme);

  const stats = c.edges.map((e) => {
    const ret = e.pts === null ? null : c.you - e.pts;
    const won = e.pts !== null && e.pts > 0;
    return div({ flexDirection: 'column', marginRight: 36 }, [
      div({ alignItems: 'center', fontFamily: SANS, fontWeight: 500, fontSize: 20, color: muted }, [
        div({ width: 9, height: 9, borderRadius: 999, background: gold ? ink : e.color, marginRight: 9, opacity: gold ? 0.5 : 1 }),
        e.label,
      ]),
      div({ marginTop: 6, alignItems: 'baseline', fontFamily: MONO, fontWeight: 500, fontSize: 28, color: ret === null ? faint : text }, [
        ret === null ? '–' : signedPct(ret),
        ...(e.pts === null ? [] : [div({ marginLeft: 10, fontFamily: SANS, fontWeight: 600, fontSize: 15, letterSpacing: 1.2, padding: '3px 8px', borderRadius: 999, color: gold ? (won ? '#ffd772' : ink) : won ? UP : DOWN, border: gold && !won ? '1.5px solid rgba(6,10,19,0.35)' : 'none', background: gold ? (won ? ink : 'transparent') : won ? 'rgba(94,212,160,0.12)' : 'rgba(255,123,114,0.12)' }, won ? 'BEAT' : 'TRAILED')]),
      ]),
    ]);
  });
  const ph = c.paperHandsUsd;
  if (ph !== null && Math.abs(ph) >= 1) {
    stats.push(div({ flexDirection: 'column' }, [
      div({ fontFamily: SANS, fontWeight: 500, fontSize: 20, color: muted }, ph > 0 ? 'Cost of selling early' : 'Saved by selling'),
      div({ marginTop: 6, fontFamily: MONO, fontWeight: 500, fontSize: 28, color: gold ? ink : ph > 0 ? DOWN : UP }, compactUsd(Math.abs(ph))),
    ]));
  }

  const grain = (size: number, style: Style) => img(token, size, { position: 'absolute', ...style });

  return div(
    {
      position: 'relative',
      width: '100%',
      height: '100%',
      flexDirection: 'column',
      padding: '44px 56px 40px',
      overflow: 'hidden',
      backgroundColor: gold ? '#ffc53d' : ink,
      backgroundImage: gold
        ? `radial-gradient(ellipse at 50% 46%, ${glow} 0%, rgba(255,233,170,0) 52%), linear-gradient(160deg, #ffe3a1 0%, #ffc53d 45%, #f2a10f 100%)`
        : `radial-gradient(ellipse at 50% 46%, ${glow} 0%, transparent 52%), linear-gradient(180deg, #0b1220 0%, #060a13 100%)`,
      color: text,
      fontFamily: SANS,
    },
    [
      // Scattered grain tokens, cut by the edges like coins on a table.
      grain(190, { top: -78, left: 470, transform: 'rotate(18deg)' }),
      grain(230, { top: 150, left: -96, transform: 'rotate(-24deg)' }),
      grain(420, { bottom: -190, right: -110, transform: 'rotate(8deg)', opacity: gold ? 0.55 : 0.9 }),
      grain(96, { top: 96, right: 150, transform: 'rotate(40deg)', opacity: 0.85 }),

      div({ alignItems: 'center', justifyContent: 'space-between' }, [
        div({ alignItems: 'center', fontFamily: SANS, fontWeight: 600, fontSize: 32, letterSpacing: -1.2, color: text }, [img(gold ? MARK_INK : MARK, 36, { marginRight: 11 }), 'koku']),
        div({ fontFamily: MONO, fontSize: 16, letterSpacing: 2.4, color: muted, padding: '8px 15px', border: `1px solid ${line}`, borderRadius: 999, background: gold ? 'rgba(255,255,255,0.22)' : 'rgba(6,10,19,0.55)' }, `SOLANA · LAST ${windowLabel(c.days).toUpperCase()}`),
      ]),

      div({ flexDirection: 'column', alignItems: 'center', marginTop: 34 }, [
        div({ fontFamily: MONO, fontSize: 18, letterSpacing: 3, color: muted }, 'MY PORTFOLIO'),
        div({ marginTop: 2, fontFamily: SANS, fontWeight: 600, fontSize: 196, letterSpacing: -10, lineHeight: 1.04, backgroundImage: numberFill, backgroundClip: 'text', color: 'transparent', padding: '0 12px' }, signedPct(c.you)),
        div({ marginTop: 6, alignItems: 'center', fontFamily: SANS, fontWeight: 600, fontSize: 34, letterSpacing: -0.6, color: text }, [img(gold ? MARK_INK : MARK, 34, { marginRight: 12 }), cardHeadline(c)]),
      ]),

      div({ marginTop: 'auto', alignItems: 'flex-end', justifyContent: 'space-between' }, [
        div({ flexDirection: 'column' }, [
          div({}, stats),
          div({ marginTop: 18, alignItems: 'center', fontFamily: MONO, fontSize: 14, letterSpacing: 1, color: faint }, ['Data by', img(CG_SYMBOL, 20, { marginLeft: 8 })]),
        ]),
        div({ flexShrink: 0, whiteSpace: 'nowrap', fontFamily: MONO, fontWeight: 500, fontSize: 19, color: gold ? ink : IVORY, padding: '10px 16px', borderRadius: 999, background: gold ? 'rgba(255,255,255,0.35)' : 'rgba(6,10,19,0.62)', border: `1px solid ${line}` }, host),
      ]),
    ],
  );
}

/** Every character the card can draw, so the font subsets cover it. */
export function cardText(c: CardInput, host: string): string {
  return `koku SOLANA · LAST ${windowLabel(c.days).toUpperCase()} MY PORTFOLIO BEAT TRAILED ${c.edges.map((e) => e.label).join(' ')} – ${cardHeadline(c)} ${cardSentence(c)} Cost of selling early Saved by selling ${host} Data by Coingecko API 0123456789.,+−%$KMB`;
}
