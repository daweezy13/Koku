// GET /api/portfolio?address=<solana address>[&lite=1]
// lite=1 skips the PnL call, for wallets that are only being compared.
// Holdings from Coingecko's onchain wallet balances endpoint and trading PnL
// from its wallet PnL endpoint, both on the Solana network.
import { cg, CoingeckoError, json, SOLANA_ADDRESS } from './_lib/coingecko';

export const config = { runtime: 'edge' };

interface BalancesResponse {
  data: {
    attributes: {
      total_value_usd: string | null;
      balances: {
        network: string;
        address: string;
        token_type: string;
        name: string;
        symbol: string;
        decimals: number;
        coingecko_coin_id: string | null;
        balance_raw: string;
        balance: string | null;
        price_usd: string | null;
        value_usd: string | null;
        h24_price_change_percentage: string | null;
      }[];
    };
  };
}

interface PnlResponse {
  data: {
    attributes: {
      total_realized_pnl_usd: string | null;
      total_unrealized_pnl_usd: string | null;
      token_stats: {
        address: string;
        symbol: string;
        name: string;
        realized_pnl_usd: string | null;
        unrealized_pnl_usd: string | null;
        average_buy_price_usd: string | null;
        total_buy_usd: string | null;
        total_sell_usd: string | null;
      }[];
    };
  };
}

const num = (s: string | null | undefined): number | null => {
  if (s === null || s === undefined) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

export default async function handler(req: Request): Promise<Response> {
  const params = new URL(req.url).searchParams;
  const address = params.get('address')?.trim() ?? '';
  const lite = params.get('lite') === '1';
  if (!SOLANA_ADDRESS.test(address)) return json({ error: 'That is not a Solana address.' }, 400);

  try {
    const [balances, pnl] = await Promise.all([
      cg<BalancesResponse>(`/onchain/wallets/${address}/balances`, {
        networks: 'solana',
        value_usd_min: 1, // skip dust
        reserve_in_usd_min: 10000, // skip spam tokens with no real liquidity
        per_page: 100,
      }, 60_000),
      lite
        ? Promise.resolve({ error: 'Not requested' } as const)
        : cg<PnlResponse>(`/onchain/wallets/${address}/pnl`, { networks: 'solana', per_page: 100 }, 60_000)
          .catch((e: unknown) => ({ error: e instanceof Error ? e.message : 'PnL unavailable' })),
    ]);

    const holdings = balances.data.attributes.balances.map((b) => {
      const amount = num(b.balance) ?? Number(b.balance_raw) / 10 ** b.decimals;
      return {
        key: b.coingecko_coin_id ? `coin:${b.coingecko_coin_id}` : `solana:${b.address}`,
        mint: b.address,
        symbol: b.symbol,
        name: b.name,
        amount,
        priceUsd: num(b.price_usd),
        valueUsd: num(b.value_usd),
        change24hPct: num(b.h24_price_change_percentage),
        coinId: b.coingecko_coin_id,
      };
    });

    const pnlBody = 'error' in pnl
      ? { error: pnl.error }
      : {
          realizedUsd: num(pnl.data.attributes.total_realized_pnl_usd),
          unrealizedUsd: num(pnl.data.attributes.total_unrealized_pnl_usd),
          tokens: pnl.data.attributes.token_stats.map((t) => ({
            mint: t.address,
            symbol: t.symbol,
            name: t.name,
            realizedUsd: num(t.realized_pnl_usd),
            unrealizedUsd: num(t.unrealized_pnl_usd),
            avgBuyUsd: num(t.average_buy_price_usd),
            boughtUsd: num(t.total_buy_usd),
            soldUsd: num(t.total_sell_usd),
          })),
        };

    return json({
      address,
      totalValueUsd: num(balances.data.attributes.total_value_usd),
      holdings,
      pnl: pnlBody,
      fetchedAt: new Date().toISOString(),
    }, 200, 60);
  } catch (e) {
    const status = e instanceof CoingeckoError ? e.status : 500;
    return json({ error: e instanceof Error ? e.message : 'Something went wrong' }, status >= 500 ? 502 : status);
  }
}
