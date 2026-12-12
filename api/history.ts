// GET /api/history?days=90&keys=coin:bitcoin,solana:<mint>,...
// Daily USD prices for each asset. "coin:<id>" uses /coins/{id}/market_chart;
// "solana:<mint>" uses the contract endpoint on the solana asset platform.
import { cg, json, pool, SOLANA_ADDRESS } from './_lib/coingecko';

export const config = { runtime: 'edge' };

const WINDOWS = new Set([30, 90, 180, 365]);
const COIN_ID = /^[a-z0-9-]{1,80}$/;
const MAX_KEYS = 25;

interface MarketChart { prices: [number, number][] }

export default async function handler(req: Request): Promise<Response> {
  const params = new URL(req.url).searchParams;
  const days = Number(params.get('days'));
  if (!WINDOWS.has(days)) return json({ error: 'days must be 30, 90, 180 or 365.' }, 400);

  const keys = [...new Set((params.get('keys') ?? '').split(',').map((k) => k.trim()).filter(Boolean))];
  if (keys.length === 0 || keys.length > MAX_KEYS) return json({ error: `Ask for 1 to ${MAX_KEYS} assets.` }, 400);

  const series: Record<string, [number, number][]> = {};
  const errors: Record<string, string> = {};

  await pool(keys, 6, async (key) => {
    const [kind, id] = key.split(':');
    let path: string;
    if (kind === 'coin' && COIN_ID.test(id)) path = `/coins/${id}/market_chart`;
    else if (kind === 'solana' && SOLANA_ADDRESS.test(id)) path = `/coins/solana/contract/${id}/market_chart`;
    else { errors[key] = 'Unrecognized asset key'; return; }
    try {
      const chart = await cg<MarketChart>(path, { vs_currency: 'usd', days, interval: 'daily' }, 15 * 60_000);
      series[key] = chart.prices;
    } catch (e) {
      errors[key] = e instanceof Error ? e.message : 'No history';
    }
  });

  return json({ days, series, errors, fetchedAt: new Date().toISOString() }, 200, 900);
}
