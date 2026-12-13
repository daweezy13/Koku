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
const INK = '#0b1220';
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

export function cardTree(c: CardInput, host: string): El {
  const won = c.edges.filter((e) => e.pts !== null && e.pts > 0).length;
  const counted = c.edges.filter((e) => e.pts !== null).length;
  const headline = counted === 0 ? 'My Solana portfolio' : won === counted ? (counted === 1 ? 'Beat it.' : counted === 2 ? 'Beat both.' : 'Beat all three.')
    : won === 0 ? (counted === 1 ? 'Lost to it.' : counted === 2 ? 'Lost to both.' : 'Lost to all three.')
    : `Beat ${won} of ${counted}.`;

  const tiles = c.edges.map((e) => {
    const good = e.pts !== null && e.pts > 0;
    return div(
      {
        flexDirection: 'column',
        flex: 1,
        padding: '18px 26px',
        borderRadius: 22,
        background: 'rgba(255,255,255,0.045)',
        border: '1px solid rgba(255,255,255,0.09)',
        borderTop: `4px solid ${e.color}`,
      },
      [
        div({ alignItems: 'center', justifyContent: 'space-between', fontSize: 26, color: 'rgba(255,255,255,0.62)' }, [
          div({}, `vs ${e.label}`),
          div(
            {
              fontSize: 18,
              padding: '6px 12px',
              borderRadius: 999,
              color: e.pts === null ? 'rgba(255,255,255,0.5)' : good ? INK : '#fff',
              background: e.pts === null ? 'rgba(255,255,255,0.08)' : good ? UP : 'rgba(255,123,114,0.25)',
            },
            e.pts === null ? 'n/a' : good ? 'WON' : 'LOST',
          ),
        ]),
        div({ marginTop: 8, alignItems: 'baseline', fontSize: 52, letterSpacing: -1.5, color: e.pts === null ? 'rgba(255,255,255,0.5)' : good ? UP : DOWN }, [
          e.pts === null ? '–' : `${e.pts >= 0 ? '+' : '−'}${Math.abs(e.pts).toFixed(1)}`,
          el('span', { fontSize: 24, marginLeft: 8, color: 'rgba(255,255,255,0.5)' }, 'pts'),
        ]),
      ],
    );
  });

  const ph = c.paperHandsUsd;
  const strip = ph === null || Math.abs(ph) < 1 ? null : div(
    {
      marginTop: 18,
      padding: '12px 24px',
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'space-between',
      background: ph > 0 ? 'rgba(255,123,114,0.10)' : 'rgba(94,212,160,0.10)',
      border: `1px solid ${ph > 0 ? 'rgba(255,123,114,0.35)' : 'rgba(94,212,160,0.35)'}`,
      fontSize: 26,
      color: 'rgba(255,255,255,0.8)',
    },
    [
      div({}, ph > 0 ? 'Paper hands tax (selling too early)' : 'Good exits saved'),
      div({ fontSize: 32, color: ph > 0 ? DOWN : UP }, compactUsd(Math.abs(ph))),
    ],
  );

  return div(
    {
      width: '100%',
      height: '100%',
      flexDirection: 'column',
      padding: '42px 60px 36px',
      backgroundColor: INK,
      backgroundImage: 'radial-gradient(circle at 18% 0%, rgba(255,197,61,0.16), transparent 46%), radial-gradient(circle at 100% 100%, rgba(127,168,255,0.14), transparent 50%)',
      color: IVORY,
    },
    [
      div({ alignItems: 'center', justifyContent: 'space-between', fontSize: 26, color: 'rgba(255,255,255,0.62)' }, [
        div({ alignItems: 'center', fontSize: 36, color: IVORY, letterSpacing: -1 }, [
          img(MARK, 40, { marginRight: 12 }),
          'koku',
        ]),
        div({}, `Solana wallet · last ${windowLabel(c.days)}`),
      ]),
      div({ marginTop: 22, alignItems: 'flex-end', justifyContent: 'space-between' }, [
        div({ flexDirection: 'column' }, [
          div({ fontSize: 30, color: 'rgba(255,255,255,0.62)' }, 'My holdings today, replayed vs gold, Bitcoin and the S&P 500'),
          div({ fontSize: 120, letterSpacing: -5, lineHeight: 1, marginTop: 4, color: c.you >= 0 ? UP : DOWN }, signedPct(c.you)),
        ]),
        div({ fontSize: 46, letterSpacing: -1, marginBottom: 14 }, headline),
      ]),
      div({ marginTop: 24, gap: 22 }, tiles),
      ...(strip ? [strip] : []),
      div({ marginTop: 'auto', justifyContent: 'space-between', fontSize: 22, color: 'rgba(255,255,255,0.45)' }, [
        div({}, `Race your wallet at ${host}`),
        div({}, 'Data by Coingecko API'),
      ]),
    ],
  );
}
