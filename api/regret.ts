// GET /api/regret?address=<solana address>
// The raw material for the paper hands report: the wallet's swaps over the
// last 180 days (Coingecko onchain wallet trades), grouped by token, plus a
// daily price series for each token from the pool it traded in (Coingecko
// onchain pool OHLCV). All the "what if" maths happens in the browser.
import { cg, CoingeckoError, json, pool, SOLANA_ADDRESS } from './_lib/coingecko';

export const config = { runtime: 'edge' };

const WINDOW_DAYS = 180;
const STEP_DAYS = 15; // the trades endpoint takes at most 30 days per request
const MAX_PAGES_PER_STEP = 2;
const MAX_TOKENS = 12;
const MAX_HELD = 10;
const FLOW_WINDOWS = [30, 90, 180] as const;
const WSOL = 'So11111111111111111111111111111111111111112';
const NATIVE_SOL = '11111111111111111111111111111111';

// Treated as cash: swapping into these is selling, swapping out of them is buying.
const QUOTE = new Set([
  'So11111111111111111111111111111111111111112', // wSOL
  '11111111111111111111111111111111', // native SOL
  'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', // USDC
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', // USDT
  'USD1ttGY1N17NEEHLmELoaybftRBUSErhqYiQzvEmuB', // USD1
  '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo', // PYUSD
]);

interface TradesResponse {
  data: {
    attributes: {
      pool_address: string;
      block_timestamp: string;
      tx_hash: string;
      from_token_address: string;
      to_token_address: string;
      from_token_amount: string;
      to_token_amount: string;
      price_from_in_usd: string | null;
      price_to_in_usd: string | null;
      volume_in_usd: string | null;
      is_anomalous?: boolean;
    };
  }[];
  meta?: { next_cursor: string | null };
}

interface OhlcvResponse {
  data: { attributes: { ohlcv_list: [number, number, number, number, number, number][] } };
  meta?: {
    base?: { address: string; name: string; symbol: string };
    quote?: { address: string; name: string; symbol: string };
  };
}

export interface Fill {
  t: number; // unix seconds
  amount: number;
  priceUsd: number;
  usd: number;
  tx: string;
}

interface Acc {
  mint: string;
  buys: Fill[];
  sells: Fill[];
  pools: Map<string, number>;
}

const n = (s: string | null | undefined) => {
  const v = Number(s);
  return Number.isFinite(v) ? v : 0;
};
const day = (d: Date) => d.toISOString().slice(0, 10);

interface Fetched {
  trades: TradesResponse['data'];
  partial: boolean;
  /** Seconds of the window the fetched trades actually span. */
  coveredSeconds: number;
  /** Windows whose trades didn't all fit, with the span that did. */
  sampled: { from: string; to: string; firstTrade: number; lastTrade: number }[];
}

async function fetchTrades(address: string): Promise<Fetched> {
  const now = Date.now();
  const windows: { from: string; to: string }[] = [];
  for (let back = 0; back < WINDOW_DAYS; back += STEP_DAYS) {
    const to = new Date(now - back * 86400_000);
    const from = new Date(now - Math.min(back + STEP_DAYS, WINDOW_DAYS) * 86400_000);
    windows.push({ from: day(from), to: back === 0 ? to.toISOString().slice(0, 16) : day(to) });
  }
  let partial = false;
  let coveredSeconds = 0;
  const sampled: Fetched['sampled'] = [];
  const pages = await pool(windows, 3, async (w) => {
    const out: TradesResponse['data'] = [];
    let cursor: string | null = null;
    let cut = false;
    for (let page = 0; page < MAX_PAGES_PER_STEP; page++) {
      const params: Record<string, string | number> = { from: w.from, to: w.to, per_page: 300 };
      if (cursor) params.cursor = cursor;
      const body = await cg<TradesResponse>(`/onchain/networks/solana/wallets/${address}/trades`, params, 10 * 60_000);
      out.push(...body.data);
      cursor = body.meta?.next_cursor ?? null;
      if (!cursor) break;
      if (page === MAX_PAGES_PER_STEP - 1) cut = true;
    }
    const ts = out.map((t) => Date.parse(t.attributes.block_timestamp) / 1000).filter(Number.isFinite);
    const windowSec = (Date.parse(w.to.length > 10 ? w.to + ':00Z' : w.to + 'T00:00:00Z') - Date.parse(w.from + 'T00:00:00Z')) / 1000;
    if (cut && ts.length) {
      partial = true;
      const first = Math.min(...ts);
      const last = Math.max(...ts);
      // Trades come newest first, so a cut window covers from its oldest fetched trade to its end.
      const end = Date.parse(w.to.length > 10 ? w.to + ':00Z' : w.to + 'T00:00:00Z') / 1000;
      coveredSeconds += Math.max(0, end - first);
      sampled.push({ from: w.from, to: w.to, firstTrade: first, lastTrade: last });
    } else {
      coveredSeconds += Math.max(0, windowSec);
    }
    return out;
  });
  const seen = new Set<string>();
  const trades = pages.flat().filter((t) => {
    const k = `${t.attributes.tx_hash}:${t.attributes.from_token_address}:${t.attributes.to_token_address}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  return { trades, partial, coveredSeconds, sampled };
}

export default async function handler(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const address = url.searchParams.get('address')?.trim() ?? '';
  // Coins the wallet holds now, so their trades come back even when they're
  // not among the most traded. Capped to keep the price-history calls small.
  const held = (url.searchParams.get('held') ?? '')
    .split(',')
    .map((m) => m.trim())
    .filter((m) => SOLANA_ADDRESS.test(m) && !QUOTE.has(m))
    .slice(0, MAX_HELD);
  if (!SOLANA_ADDRESS.test(address)) return json({ error: 'That is not a Solana address.' }, 400);

  try {
    const { trades, partial, coveredSeconds, sampled } = await fetchTrades(address);

    const byMint = new Map<string, Acc>();
    const acc = (mint: string) => {
      let a = byMint.get(mint);
      if (!a) byMint.set(mint, (a = { mint, buys: [], sells: [], pools: new Map() }));
      return a;
    };
    for (const { attributes: a } of trades) {
      if (a.is_anomalous) continue;
      const t = Math.floor(Date.parse(a.block_timestamp) / 1000);
      if (!QUOTE.has(a.from_token_address)) {
        const amount = n(a.from_token_amount);
        const priceUsd = n(a.price_from_in_usd);
        if (amount > 0 && priceUsd > 0) {
          const x = acc(a.from_token_address);
          x.sells.push({ t, amount, priceUsd, usd: amount * priceUsd, tx: a.tx_hash });
          x.pools.set(a.pool_address, (x.pools.get(a.pool_address) ?? 0) + 1);
        }
      }
      if (!QUOTE.has(a.to_token_address)) {
        const amount = n(a.to_token_amount);
        const priceUsd = n(a.price_to_in_usd);
        if (amount > 0 && priceUsd > 0) {
          const x = acc(a.to_token_address);
          x.buys.push({ t, amount, priceUsd, usd: amount * priceUsd, tx: a.tx_hash });
          x.pools.set(a.pool_address, (x.pools.get(a.pool_address) ?? 0) + 1);
        }
      }
    }

    // Net amount of every asset that came in through swaps since each window
    // began (bought minus sold, cash included), with the first fill's price.
    // The browser works back from today's holdings to the wallet at the start
    // of the window. Only sent when every trade was read.
    type Flow = [net: number, firstT: number, firstPx: number];
    let flows: Record<string, Record<string, Flow>> | null = null;
    if (!partial) {
      const today = Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate()) / 1000;
      flows = {};
      for (const d of FLOW_WINDOWS) {
        const cutoff = today - (d - 1) * 86400;
        const w: Record<string, Flow> = {};
        const add = (mint: string, amt: number, t: number, px: number) => {
          const m = mint === NATIVE_SOL ? WSOL : mint;
          const f = w[m] ?? (w[m] = [0, Infinity, 0]);
          f[0] += amt;
          if (px > 0 && t < f[1]) { f[1] = t; f[2] = px; }
        };
        for (const { attributes: a } of trades) {
          if (a.is_anomalous) continue;
          const t = Math.floor(Date.parse(a.block_timestamp) / 1000);
          if (!(t >= cutoff)) continue;
          add(a.from_token_address, -n(a.from_token_amount), t, n(a.price_from_in_usd));
          add(a.to_token_address, n(a.to_token_amount), t, n(a.price_to_in_usd));
        }
        for (const f of Object.values(w)) {
          if (!Number.isFinite(f[1])) f[1] = 0;
          f[0] = Number(f[0].toPrecision(10));
          f[2] = Number(f[2].toPrecision(8));
        }
        flows[d] = w;
      }
    }

    const ranked = [...byMint.values()]
      .map((a) => ({ a, weight: a.sells.reduce((s, f) => s + f.usd, 0) * 2 + a.buys.reduce((s, f) => s + f.usd, 0) }))
      .sort((x, y) => y.weight - x.weight)
      .slice(0, MAX_TOKENS)
      .map((x) => x.a);
    for (const m of held) {
      const a = byMint.get(m);
      if (a && !ranked.includes(a)) ranked.push(a);
    }

    const errors: Record<string, string> = {};
    const tokens = await pool(ranked, 6, async (a) => {
      const poolAddr = [...a.pools.entries()].sort((x, y) => y[1] - x[1])[0]?.[0];
      let series: [number, number, number][] = [];
      let symbol = a.mint.slice(0, 4);
      let name = symbol;
      if (poolAddr) {
        try {
          const o = await cg<OhlcvResponse>(`/onchain/networks/solana/pools/${poolAddr}/ohlcv/day`, {
            token: a.mint,
            currency: 'usd',
            limit: 200,
          }, 30 * 60_000);
          series = o.data.attributes.ohlcv_list
            .map(([t, , h, , c]) => [t, h, c] as [number, number, number])
            .filter(([, h, c]) => h > 0 && c > 0)
            .sort((x, y) => x[0] - y[0]);
          const meta = [o.meta?.base, o.meta?.quote].find((m) => m?.address === a.mint);
          if (meta) {
            symbol = meta.symbol;
            name = meta.name;
          }
        } catch (e) {
          errors[a.mint] = e instanceof Error ? e.message : 'No price history';
        }
      }
      return {
        mint: a.mint,
        symbol,
        name,
        buys: a.buys.sort((x, y) => x.t - y.t),
        sells: a.sells.sort((x, y) => x.t - y.t),
        series,
        priceNow: series.length ? series[series.length - 1][2] : null,
      };
    });

    return json({
      address,
      windowDays: WINDOW_DAYS,
      tradeCount: trades.length,
      partial,
      coveredDays: Math.round((coveredSeconds / 86400) * 10) / 10,
      sampled,
      flows,
      tokens,
      errors,
      fetchedAt: new Date().toISOString(),
    }, 200, 600);
  } catch (e) {
    const status = e instanceof CoingeckoError ? e.status : 500;
    return json({ error: e instanceof Error ? e.message : 'Something went wrong' }, status >= 500 ? 502 : status);
  }
}
