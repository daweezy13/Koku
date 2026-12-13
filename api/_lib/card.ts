// The share card for X: a 1200x630 picture of a wallet's scorecard. It is
// built from plain element objects (the same shape JSX compiles to), so it
// needs no React on the server. Everything on it comes from the query string
// the app writes, which holds numbers only: no address, no holdings.

export interface CardInput {
  days: number;
  you: number;
  edges: { id: 'gold' | 'btc' | 'spx'; label: string; color: string; pts: number | null }[];
  paperHandsUsd: number | null;
}

const WINDOW_LABEL: Record<number, string> = { 30: '30 days', 90: '90 days', 180: '6 months', 365: '12 months' };
const EDGES = [
  { id: 'gold', label: 'Gold', color: '#e6dab4' },
  { id: 'btc', label: 'Bitcoin', color: '#ff8a4c' },
  { id: 'spx', label: 'S&P 500', color: '#7fa8ff' },
] as const;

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
    edges: EDGES.map((e) => ({ ...e, pts: num(params.get(e.id), -1_000_000, 1_000_000) })),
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

const NAME_IN_SENTENCE: Record<CardInput['edges'][number]['id'], string> = { gold: 'gold', btc: 'Bitcoin', spx: 'the S&P\u00a0500' };
const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

export function cardSentence(c: CardInput): string {
  const beat = c.edges.filter((e) => e.pts !== null && e.pts > 0).map((e) => NAME_IN_SENTENCE[e.id]);
  const lost = c.edges.filter((e) => e.pts !== null && e.pts <= 0).map((e) => NAME_IN_SENTENCE[e.id]);
  if (!beat.length && !lost.length) return 'Raced against gold, Bitcoin and the S&P 500.';
  if (!lost.length) return `Beat ${list(beat)}.`;
  if (!beat.length) return `Trailed ${list(lost)}.`;
  return `Beat ${list(beat)}. Trailed ${list(lost)}.`;
}

const MUTED = 'rgba(245,241,232,0.55)';
const FAINT = 'rgba(245,241,232,0.38)';
const LINE = 'rgba(245,241,232,0.10)';
const GOLD = '#FFC53D';
const SANS = 'Geist';
const MONO = 'Geist Mono';
const SERIF = 'Newsreader';

export function cardTree(c: CardInput, host: string): El {
  const rows = [
    { key: 'you', label: 'You', color: GOLD, ret: c.you, pts: null as number | null },
    ...c.edges.map((e) => ({ key: e.id, label: e.label, color: e.color, ret: e.pts === null ? null : c.you - e.pts, pts: e.pts })),
  ];
  const vals = rows.map((r) => r.ret).filter((v): v is number => v !== null);
  const lo = Math.min(0, ...vals);
  const hi = Math.max(0, ...vals);
  const span = hi - lo || 1;
  const BAR = 236;
  const zero = ((0 - lo) / span) * BAR;

  const bars = rows.map((r) => {
    const w = r.ret === null ? 0 : Math.max(4, (Math.abs(r.ret) / span) * BAR);
    const left = r.ret === null ? zero : r.ret >= 0 ? zero : zero - w;
    const isYou = r.key === 'you';
    return div({ alignItems: 'center', height: 58, borderTop: isYou ? 'none' : `1px solid ${LINE}` }, [
      div({ width: 116, alignItems: 'center', fontFamily: SANS, fontWeight: isYou ? 600 : 500, fontSize: 22, color: isYou ? IVORY : MUTED }, [
        div({ width: 10, height: 10, borderRadius: 999, background: r.color, marginRight: 12 }),
        r.label,
      ]),
      div({ position: 'relative', width: BAR, height: 58, marginLeft: 14, alignItems: 'center' }, [
        div({ position: 'absolute', left: zero, top: 10, width: 1, height: 38, background: 'rgba(245,241,232,0.22)' }),
        r.ret === null
          ? div({ position: 'absolute', left: zero + 10, fontFamily: MONO, fontSize: 16, color: FAINT }, 'no data')
          : div({ position: 'absolute', left, width: w, height: isYou ? 22 : 16, borderRadius: 6, background: r.color, opacity: isYou ? 1 : 0.85 }),
      ]),
      div({ width: 106, justifyContent: 'flex-end', fontFamily: MONO, fontWeight: 500, fontSize: 22, color: r.ret === null ? FAINT : isYou ? (r.ret >= 0 ? UP : DOWN) : IVORY }, r.ret === null ? '–' : signedPct(r.ret)),
    ]);
  });

  const ph = c.paperHandsUsd;
  const extra = ph === null || Math.abs(ph) < 1 ? null : div({ marginTop: 26, alignItems: 'baseline', fontFamily: SANS, fontSize: 22, color: MUTED }, [
    ph > 0 ? 'Cost of selling early, 6 months' : 'Saved by selling, 6 months',
    div({ marginLeft: 12, fontFamily: MONO, fontWeight: 500, fontSize: 26, color: ph > 0 ? DOWN : UP }, compactUsd(Math.abs(ph))),
  ]);

  return div(
    {
      width: '100%',
      height: '100%',
      flexDirection: 'column',
      padding: '46px 64px 38px',
      backgroundColor: '#060A13',
      backgroundImage: 'radial-gradient(circle at 12% -10%, rgba(255,197,61,0.20), transparent 42%), radial-gradient(circle at 105% 110%, rgba(127,168,255,0.12), transparent 45%)',
      color: IVORY,
      fontFamily: SANS,
    },
    [
      div({ alignItems: 'center', justifyContent: 'space-between' }, [
        div({ alignItems: 'center', fontFamily: SANS, fontWeight: 600, fontSize: 34, letterSpacing: -1.2, color: IVORY }, [img(MARK, 38, { marginRight: 12 }), 'koku']),
        div({ fontFamily: MONO, fontSize: 17, letterSpacing: 2.5, color: MUTED, padding: '9px 16px', border: `1px solid ${LINE}`, borderRadius: 999 }, `SOLANA · LAST ${windowLabel(c.days).toUpperCase()}`),
      ]),
      div({ marginTop: 54, justifyContent: 'space-between', alignItems: 'flex-start' }, [
        div({ flexDirection: 'column', width: 520 }, [
          div({ fontFamily: MONO, fontSize: 17, letterSpacing: 2.5, color: MUTED }, 'MY PORTFOLIO'),
          div({ marginTop: 8, fontFamily: MONO, fontWeight: 500, fontSize: 132, letterSpacing: -6, lineHeight: 1, color: c.you >= 0 ? UP : DOWN }, signedPct(c.you)),
          div({ marginTop: 22, fontFamily: SERIF, fontSize: 40, lineHeight: 1.15, letterSpacing: -0.6, color: IVORY }, cardSentence(c)),
          ...(extra ? [extra] : []),
        ]),
        div({ flexDirection: 'column', width: 520, padding: '18px 24px 10px', borderRadius: 24, background: 'rgba(17,26,43,0.72)', border: `1px solid ${LINE}` }, [
          div({ fontFamily: MONO, fontSize: 15, letterSpacing: 2, color: FAINT, marginBottom: 6 }, `RETURN OVER THE SAME ${windowLabel(c.days).toUpperCase()}`),
          ...bars,
        ]),
      ]),
      div({ marginTop: 'auto', paddingTop: 18, borderTop: `1px solid ${LINE}`, justifyContent: 'space-between', fontFamily: MONO, fontSize: 17, color: FAINT }, [
        div({}, `Race your wallet at ${host}`),
        div({}, 'Data by Coingecko API'),
      ]),
    ],
  );
}

/** Every character the card can draw, so the font subsets cover it. */
export function cardText(c: CardInput, host: string): string {
  return `koku SOLANA · LAST ${windowLabel(c.days).toUpperCase()} MY PORTFOLIO RETURN OVER THE SAME You Gold Bitcoin S&P 500 no data – ${cardSentence(c)} Cost of selling early, 6 months Saved by selling, Race your wallet at ${host} Data by Coingecko API 0123456789.,+−%$KMB`;
}
