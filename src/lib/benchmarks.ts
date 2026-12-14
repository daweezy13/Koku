import { BRAND } from './brand';

import { useSyncExternalStore } from 'react';

// Every reference comes from Coingecko, priced in USD. There are three slots,
// one per sector, and each can be swapped for another asset in its sector.
// Equities and most commodities are tokenized: SPYx tracks the S&P 500 on
// Solana, PAX Gold is backed by one troy ounce of gold each, and so on.
// The slot ids are the defaults' names; they key the chart rows and the share link.
export type Slot = 'gold' | 'btc' | 'spx';

export interface Reference {
  /** Short code kept in the browser and in share links. */
  ref: string;
  key: string; // history key used by /api/history
  label: string;
  short: string;
  via: string;
  /** How the name reads mid-sentence: "gold", "the S&P 500". */
  inSentence: string;
}

export interface Benchmark extends Reference {
  id: Slot;
  color: string;
}

export const SECTORS: { slot: Slot; label: string; color: string; options: Reference[] }[] = [
  {
    slot: 'gold',
    label: 'Commodities',
    color: BRAND.champagne,
    options: [
      { ref: 'gold', key: 'coin:pax-gold', label: 'Gold', short: 'Gold', via: 'PAX Gold (PAXG)', inSentence: 'gold' },
      { ref: 'silver', key: 'coin:kinesis-silver', label: 'Silver', short: 'Silver', via: 'Kinesis Silver (KAG)', inSentence: 'silver' },
      { ref: 'oil', key: 'coin:united-states-oil-fund-ondo-tokenized', label: 'Oil', short: 'Oil', via: 'United States Oil Fund, tokenized by Ondo (USOon)', inSentence: 'oil' },
    ],
  },
  {
    slot: 'btc',
    label: 'Crypto',
    color: BRAND.ember,
    options: [
      { ref: 'btc', key: 'coin:bitcoin', label: 'Bitcoin', short: 'BTC', via: 'Bitcoin (BTC)', inSentence: 'Bitcoin' },
      { ref: 'eth', key: 'coin:ethereum', label: 'Ethereum', short: 'ETH', via: 'Ethereum (ETH)', inSentence: 'Ethereum' },
      { ref: 'sol', key: 'coin:solana', label: 'Solana', short: 'SOL', via: 'Solana (SOL)', inSentence: 'Solana' },
    ],
  },
  {
    slot: 'spx',
    label: 'Equities',
    color: BRAND.sky,
    options: [
      { ref: 'spx', key: 'coin:sp500-xstock', label: 'S&P 500', short: 'S&P', via: 'SP500 xStock (SPYx) on Solana', inSentence: 'the S&P 500' },
      { ref: 'ndx', key: 'coin:nasdaq-xstock', label: 'Nasdaq', short: 'Nasdaq', via: 'Nasdaq xStock (QQQx) on Solana', inSentence: 'the Nasdaq' },
      { ref: 'nvda', key: 'coin:nvidia-xstock', label: 'Nvidia', short: 'NVDA', via: 'NVIDIA xStock (NVDAx) on Solana', inSentence: 'Nvidia' },
      { ref: 'tsla', key: 'coin:tesla-xstock', label: 'Tesla', short: 'TSLA', via: 'Tesla xStock (TSLAx) on Solana', inSentence: 'Tesla' },
    ],
  },
];

export type Choice = Record<Slot, string>;
export const DEFAULT_CHOICE: Choice = { gold: 'gold', btc: 'btc', spx: 'spx' };

/** The three references for a choice. An unknown code falls back to the sector's default. */
export function resolve(choice: Partial<Choice>): Benchmark[] {
  return SECTORS.map((s) => {
    const opt = s.options.find((o) => o.ref === choice[s.slot]) ?? s.options[0];
    return { ...opt, id: s.slot, color: s.color };
  });
}

/** Gold, Bitcoin and the S&P 500: the defaults, and what the landing page draws. */
export const BENCHMARKS: Benchmark[] = resolve(DEFAULT_CHOICE);

export const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

// What this browser last chose: the three references, and an optional starting
// amount that turns percentages into dollars. Kept in localStorage only.
const CHOICE_KEY = 'koku.refs.v1';
const STAKE_KEY = 'koku.stake.v1';
export const MAX_STAKE = 1e9;

export function parseStake(raw: string | null): number | null {
  if (raw === null) return null;
  const n = Number(String(raw).replace(/[$,\s]/g, ''));
  return Number.isFinite(n) && n > 0 && n <= MAX_STAKE ? n : null;
}

interface Prefs { choice: Choice; benchmarks: Benchmark[]; stake: number | null }

function read(): Prefs {
  let choice: Choice = DEFAULT_CHOICE;
  let stake: number | null = null;
  try {
    const raw = JSON.parse(localStorage.getItem(CHOICE_KEY) ?? 'null');
    if (raw && typeof raw === 'object') choice = { ...DEFAULT_CHOICE, ...raw };
    stake = parseStake(localStorage.getItem(STAKE_KEY));
  } catch { /* storage blocked: defaults for this visit */ }
  const benchmarks = resolve(choice);
  return { choice: Object.fromEntries(benchmarks.map((b) => [b.id, b.ref])) as Choice, benchmarks, stake };
}

let prefs: Prefs | null = null;
const listeners = new Set<() => void>();
const current = () => (prefs ??= read());
const publish = (next: Prefs) => { prefs = next; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export function setReference(slot: Slot, ref: string) {
  const choice = { ...current().choice, [slot]: ref };
  try { localStorage.setItem(CHOICE_KEY, JSON.stringify(choice)); } catch { /* this visit only */ }
  publish({ ...current(), choice, benchmarks: resolve(choice) });
}

export function setStake(stake: number | null) {
  try { if (stake === null) localStorage.removeItem(STAKE_KEY); else localStorage.setItem(STAKE_KEY, String(stake)); } catch { /* this visit only */ }
  publish({ ...current(), stake });
}

/** The references and starting amount chosen in this browser. */
export const usePrefs = (): Prefs => useSyncExternalStore(subscribe, current, current);

export const YOU_COLOR = BRAND.gold400;

export const WINDOWS = [
  { days: 30, label: '30D', long: 'the last 30 days' },
  { days: 90, label: '90D', long: 'the last 90 days' },
  { days: 180, label: '6M', long: 'the last 6 months' },
  { days: 365, label: '1Y', long: 'the last year' },
] as const;
export type WindowDays = (typeof WINDOWS)[number]['days'];
