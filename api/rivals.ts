// GET /api/rivals?mints=<mint>,<mint>,...
// For each token, its top 50 traders by realized profit, from Coingecko's
// onchain top traders endpoint. The browser ranks the wallet against them.
// Coingecko only covers tokens created after Sept 2023 and skips stablecoins
// and wrapped SOL, so some tokens come back with an error, which is fine.
import { cg, json, pool, SOLANA_ADDRESS } from './_lib/coingecko';

export const config = { runtime: 'edge' };

const MAX_MINTS = 6;

interface TopTradersResponse {
  data: {
    attributes: {
      traders: {
        address: string;
        name: string | null;
        label: string | null;
        realized_pnl_usd: string | null;
        unrealized_pnl_usd: string | null;
        average_buy_price_usd: string | null;
        average_sell_price_usd: string | null;
        total_buy_usd: string | null;
        total_sell_usd: string | null;
      }[];
    };
  };
}

const num = (s: string | null | undefined) => {
  if (s === null || s === undefined) return null;
  const v = Number(s);
  return Number.isFinite(v) ? v : null;
};

export default async function handler(req: Request): Promise<Response> {
  const mints = (new URL(req.url).searchParams.get('mints') ?? '')
    .split(',')
    .map((m) => m.trim())
    .filter((m) => SOLANA_ADDRESS.test(m))
    .slice(0, MAX_MINTS);
  if (!mints.length) return json({ error: 'Give one or more token mints.' }, 400);

  const errors: Record<string, string> = {};
  const rivals: Record<string, unknown[]> = {};
  await pool(mints, 3, async (mint) => {
    try {
      const body = await cg<TopTradersResponse>(`/onchain/networks/solana/tokens/${mint}/top_traders`, {
        traders: 50,
        sort: 'realized_pnl_usd_desc',
        include_address_label: 'true',
      }, 15 * 60_000);
      rivals[mint] = body.data.attributes.traders.map((t) => ({
        address: t.address,
        label: t.name ?? t.label,
        realizedUsd: num(t.realized_pnl_usd),
        unrealizedUsd: num(t.unrealized_pnl_usd),
        avgBuyUsd: num(t.average_buy_price_usd),
        avgSellUsd: num(t.average_sell_price_usd),
        boughtUsd: num(t.total_buy_usd),
        soldUsd: num(t.total_sell_usd),
      }));
    } catch (e) {
      errors[mint] = e instanceof Error ? e.message : 'Unavailable';
    }
  });

  return json({ rivals, errors, fetchedAt: new Date().toISOString() }, 200, 900);
}
