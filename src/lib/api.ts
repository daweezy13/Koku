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

export const fetchPortfolio = (address: string) =>
  get<ApiPortfolio>(`/api/portfolio?address=${encodeURIComponent(address)}`);

export const fetchHistory = (keys: string[], days: number) =>
  get<ApiHistory>(`/api/history?days=${days}&keys=${keys.map(encodeURIComponent).join(',')}`);
