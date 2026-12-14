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

interface CoinResponse { categories?: (string | null)[] }
interface TokenInfoResponse { data?: { attributes?: { categories?: (string | null)[] | null } } }

async function categoriesOf(mint: string, coinId: string | null): Promise<string[]> {
  const clean = (xs: (string | null)[] | null | undefined) => (xs ?? []).filter((x): x is string => typeof x === 'string' && x.length > 0);
  if (coinId) {
    try {
      const coin = await cg<CoinResponse>(`/coins/${coinId}`, {
        localization: 'false', tickers: 'false', market_data: 'false', community_data: 'false', developer_data: 'false', sparkline: 'false',
      }, DAY);
      const cats = clean(coin.categories);
      if (cats.length) return cats;
    } catch { /* fall through to the onchain info */ }
  }
  try {
    const info = await cg<TokenInfoResponse>(`/onchain/networks/solana/tokens/${mint}/info`, {}, DAY);
    return clean(info.data?.attributes?.categories);
  } catch {
    return [];
  }
}

export default async function handler(req: Request): Promise<Response> {
  const raw = new URL(req.url).searchParams.get('tokens') ?? '';
  const items = raw.split(',').map((s) => s.trim()).filter(Boolean).slice(0, MAX).map((s) => {
    const [mint, id] = s.split(':');
    return { mint, coinId: id && COIN_ID.test(id) ? id : null };
  }).filter((t) => SOLANA_ADDRESS.test(t.mint));
  if (items.length === 0) return json({ error: 'No token addresses given.' }, 400);

  const results = await pool(items, 4, async (t) => {
    const categories = await categoriesOf(t.mint, t.coinId);
    return { mint: t.mint, type: coinType(categories) as CoinType, categories: categories.slice(0, 6) };
  });
  return json({ tokens: results, fetchedAt: new Date().toISOString() }, 200, 86400);
}
