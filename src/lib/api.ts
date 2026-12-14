import type { CoinType } from '../../api/_lib/categories';
import type { PricePoint } from './analytics';

export interface ApiHolding {
  key: string;
  mint: string;
  symbol: string;
  name: string;
  amount: number;
  priceUsd: number | null;
  valueUsd: number | null;
  change24hPct: number | null;
  coinId: string | null;
}

export interface ApiPnlToken {
  mint: string;
  symbol: string;
  name: string;
  realizedUsd: number | null;
  unrealizedUsd: number | null;
  avgBuyUsd: number | null;
  boughtUsd: number | null;
  soldUsd: number | null;
}

export interface ApiPortfolio {
  address: string;
  totalValueUsd: number | null;
  holdings: ApiHolding[];
  pnl: { realizedUsd: number | null; unrealizedUsd: number | null; tokens: ApiPnlToken[] } | { error: string };
  fetchedAt: string;
}

export interface ApiHistory {
  days: number;
  series: Record<string, PricePoint[]>;
  errors: Record<string, string>;
  fetchedAt: string;
}

async function get<T>(url: string): Promise<T> {
  const res = await fetch(url);
  const body = await res.json().catch(() => ({ error: `Request failed (${res.status})` }));
  if (!res.ok) throw new Error((body as { error?: string }).error ?? `Request failed (${res.status})`);
  return body as T;
}

export const fetchPortfolio = (address: string, lite = false) =>
  get<ApiPortfolio>(`/api/portfolio?address=${encodeURIComponent(address)}${lite ? '&lite=1' : ''}`);

export const fetchHistory = (keys: string[], days: number) =>
  get<ApiHistory>(`/api/history?days=${days}&keys=${keys.map(encodeURIComponent).join(',')}`);

export interface ApiRegret {
  address: string;
  windowDays: number;
  tradeCount: number;
  partial: boolean;
  /** Days of the window the fetched trades span; less than windowDays when the wallet is too busy to read in full. */
  coveredDays?: number;
  sampled?: { from: string; to: string; firstTrade: number; lastTrade: number }[];
  /** Per window length in days, per mint: [net amount swapped in, first fill time, first fill USD price]. Null when not every trade was read. */
  flows?: Record<string, Record<string, [number, number, number]>> | null;
  tokens: import('./regret').RegretToken[];
  errors: Record<string, string>;
  fetchedAt: string;
}

export interface ApiRival {
  address: string;
  label: string | null;
  realizedUsd: number | null;
  unrealizedUsd: number | null;
  avgBuyUsd: number | null;
  avgSellUsd: number | null;
  boughtUsd: number | null;
  soldUsd: number | null;
}

export interface ApiRivals {
  rivals: Record<string, ApiRival[]>;
  errors: Record<string, string>;
  fetchedAt: string;
}

export const fetchRegret = (address: string, held: string[] = []) =>
  get<ApiRegret>(`/api/regret?address=${encodeURIComponent(address)}${held.length ? `&held=${held.map(encodeURIComponent).join(',')}` : ''}`);

export interface ApiCategories { tokens: { mint: string; type: CoinType; categories: string[] }[]; fetchedAt: string }

export const fetchCategories = (tokens: { mint: string; coinId: string | null }[]) =>
  get<ApiCategories>(`/api/categories?tokens=${tokens.map((t) => encodeURIComponent(t.coinId ? `${t.mint}:${t.coinId}` : t.mint)).join(',')}`);

export const fetchRivals = (mints: string[]) =>
  get<ApiRivals>(`/api/rivals?mints=${mints.map(encodeURIComponent).join(',')}`);
