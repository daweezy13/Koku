// Thin Coingecko client for the serverless functions. The API key lives only
// here, on the server: it is read from the environment and never sent to the
// browser or written into the bundle.

const PRO_BASE = 'https://pro-api.coingecko.com/api/v3';

export class CoingeckoError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

const cache = new Map<string, { at: number; body: unknown }>();

export async function cg<T>(path: string, params: Record<string, string | number>, ttlMs: number): Promise<T> {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new CoingeckoError('The server has no COINGECKO_API_KEY set.', 500);

  const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]));
  const url = `${PRO_BASE}${path}?${qs}`;
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < ttlMs) return hit.body as T;

  const res = await fetch(url, { headers: { accept: 'application/json', 'x-cg-pro-api-key': key } });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new CoingeckoError(`Coingecko ${res.status} on ${path}: ${text.slice(0, 160)}`, res.status);
  }
  const body = (await res.json()) as T;
  cache.set(url, { at: Date.now(), body });
  if (cache.size > 500) cache.delete(cache.keys().next().value as string);
  return body;
}

export function json(body: unknown, status = 200, sMaxAge = 0): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': sMaxAge > 0 ? `public, s-maxage=${sMaxAge}, stale-while-revalidate=${sMaxAge * 2}` : 'no-store',
    },
  });
}

/** Run async jobs with at most `limit` in flight. */
export async function pool<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  });
  await Promise.all(workers);
  return out;
}

// Solana addresses are base58, 32 to 44 characters.
export const SOLANA_ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
