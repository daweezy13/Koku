import { BRAND } from './brand';

// Every benchmark comes from Coingecko, priced in USD. The S&P 500 is tracked
// through SPYx, the tokenized S&P 500 ETF that trades on Solana, and gold
// through PAX Gold, a token backed by one troy ounce of gold each.
export interface Benchmark {
  key: string; // history key used by /api/history
  id: 'btc' | 'gold' | 'spx';
  label: string;
  short: string;
  color: string;
  via: string;
}

export const BENCHMARKS: Benchmark[] = [
  { key: 'coin:pax-gold', id: 'gold', label: 'Gold', short: 'Gold', color: BRAND.champagne, via: 'PAX Gold (PAXG)' },
  { key: 'coin:bitcoin', id: 'btc', label: 'Bitcoin', short: 'BTC', color: BRAND.ember, via: 'Bitcoin (BTC)' },
  { key: 'coin:sp500-xstock', id: 'spx', label: 'S&P 500', short: 'S&P', color: BRAND.sky, via: 'SP500 xStock (SPYx) on Solana' },
];

export const YOU_COLOR = BRAND.gold400;

export const WINDOWS = [
  { days: 30, label: '30D', long: 'the last 30 days' },
  { days: 90, label: '90D', long: 'the last 90 days' },
  { days: 180, label: '6M', long: 'the last 6 months' },
  { days: 365, label: '1Y', long: 'the last year' },
] as const;
export type WindowDays = (typeof WINDOWS)[number]['days'];
