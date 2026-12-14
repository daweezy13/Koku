// GET /api/categories?tokens=<mint>[:<coingecko id>],...
// The type of each coin (layer 1, memecoin, AI and so on), from Coingecko's
// categories: the coin page's curated list where the coin has one, otherwise
// the onchain token info for its Solana address.
import { cg, json, pool, SOLANA_ADDRESS } from './_lib/coingecko';
import { coinType, type CoinType } from './_lib/categories';

export const config = { runtime: 'edge' };

const DAY = 24 * 60 * 60 * 1000;
const MAX = 24;
const COIN_ID = /^[a-z0-9-]{1,80}$/;

interface CoinResponse { symbol?: string; categories?: (string | null)[] }
interface TokenInfoResponse { data?: { attributes?: { symbol?: string; categories?: (string | null)[] | null; gt_category_ids?: (string | null)[] | null } } }
interface SearchResponse { coins?: { id: string; symbol: string; market_cap_rank: number | null }[] }

const clean = (xs: (string | null)[] | null | undefined) => (xs ?? []).filter((x): x is string => typeof x === 'string' && x.length > 0);
const COIN_PARAMS = { localization: 'false', tickers: 'false', market_data: 'false', community_data: 'false', developer_data: 'false', sparkline: 'false' };

async function coinCats(id: string): Promise<{ symbol: string | null; cats: string[] }> {
  try {
    const coin = await cg<CoinResponse>(`/coins/${id}`, COIN_PARAMS, DAY);
    return { symbol: coin.symbol ?? null, cats: clean(coin.categories) };
  } catch {
    return { symbol: null, cats: [] };
  }
}

async function onchainCats(mint: string): Promise<{ symbol: string | null; cats: string[] }> {
  try {
    const a = (await cg<TokenInfoResponse>(`/onchain/networks/solana/tokens/${mint}/info`, {}, DAY)).data?.attributes;
    return { symbol: a?.symbol ?? null, cats: [...clean(a?.categories), ...clean(a?.gt_category_ids).map((c) => c.replace(/-/g, ' '))] };
  } catch {
    return { symbol: null, cats: [] };
  }
}

/** A bridged or wrapped coin takes the type of the coin it stands for, found by its symbol. */
async function underlyingCats(symbol: string, selfId: string | null): Promise<string[]> {
  try {
    const found = await cg<SearchResponse>('/search', { query: symbol }, DAY);
    const best = (found.coins ?? []).find((c) => c.symbol.toLowerCase() === symbol.toLowerCase() && c.market_cap_rank !== null && c.id !== selfId);
    return best ? (await coinCats(best.id)).cats : [];
  } catch {
    return [];
  }
}

async function typeOf(mint: string, coinId: string | null): Promise<{ type: CoinType; categories: string[]; via: 'coin' | 'onchain' | 'underlying' | null }> {
  const coin = coinId ? await coinCats(coinId) : { symbol: null, cats: [] };
  if (coinType(coin.cats) !== 'other') return { type: coinType(coin.cats), categories: coin.cats, via: 'coin' };
  const chain = await onchainCats(mint);
  const cats = [...coin.cats, ...chain.cats];
  if (coinType(cats) !== 'other') return { type: coinType(cats), categories: cats, via: 'onchain' };
  const symbol = coin.symbol ?? chain.symbol;
  if (symbol && cats.some((c) => /bridged|wrapped/i.test(c))) {
    const under = await underlyingCats(symbol, coinId);
    if (coinType(under) !== 'other') return { type: coinType(under), categories: under, via: 'underlying' };
  }
  return { type: 'other', categories: cats, via: null };
}

export default async function handler(req: Request): Promise<Response> {
  const raw = new URL(req.url).searchParams.get('tokens') ?? '';
  const items = raw.split(',').map((s) => s.trim()).filter(Boolean).slice(0, MAX).map((s) => {
    const [mint, id] = s.split(':');
    return { mint, coinId: id && COIN_ID.test(id) ? id : null };
  }).filter((t) => SOLANA_ADDRESS.test(t.mint));
  if (items.length === 0) return json({ error: 'No token addresses given.' }, 400);

  const results = await pool(items, 4, async (t) => {
    const r = await typeOf(t.mint, t.coinId);
    return { mint: t.mint, type: r.type, via: r.via, categories: r.categories.slice(0, 6) };
  });
  return json({ tokens: results, fetchedAt: new Date().toISOString() }, 200, 86400);
}
