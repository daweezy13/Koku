// Compare: put other wallets (a friend's, or a public one) on the race chart
// and rank everyone by % return over the same window. Each wallet is replayed
// the same way as yours: what it holds today, held for the whole window.
import { useEffect, useMemo, useRef, useState } from 'react';
import { fetchHistory, fetchPortfolio, type ApiHistory, type ApiPortfolio } from './api';
import { rebase, replayPortfolio, seriesStats, toDaily, type DailySeries, type Holding, type SeriesStats } from './analytics';
import { BRAND } from './brand';
import { shortAddress } from './format';
import { isSolanaAddress } from './wallet';

export const MAX_COMPARE = 3;
export const COMPARE_COLORS = [BRAND.lilac, BRAND.mint, BRAND.rose];
/** Biggest holdings per compared wallet that get price history. Keeps each wallet to about a dozen Coingecko calls. */
export const COMPARE_HOLDINGS = 10;
const STORE_KEY = 'koku.compare.v1';
const MAX_LABEL = 24;

export interface CompareEntry {
  address: string;
  label: string;
}

export interface CompareLine {
  id: string; // chart data key
  address: string;
  label: string;
  color: string;
  values: (number | null)[]; // rebased to 100
  stats: SeriesStats | null;
  coveragePct: number;
  excluded: string[];
}

/* ---------- Pure helpers ---------- */

export function cleanLabel(label: string, address: string): string {
  const t = label.replace(/\s+/g, ' ').trim().slice(0, MAX_LABEL);
  return t || shortAddress(address);
}

/** Why an address can't be added, or null if it can. */
export function addError(address: string, entries: CompareEntry[], own: string | null): string | null {
  const a = address.trim();
  if (!isSolanaAddress(a)) return 'That isn’t a Solana address.';
  if (own && a === own) return 'That’s the wallet you’re looking at.';
  if (entries.some((e) => e.address === a)) return 'That wallet is already on the chart.';
  if (entries.length >= MAX_COMPARE) return `Up to ${MAX_COMPARE} wallets at a time.`;
  return null;
}

export function valued(holdings: Holding[]): Holding[] {
  return holdings.filter((h) => (h.valueUsd ?? 0) > 0).sort((a, b) => (b.valueUsd ?? 0) - (a.valueUsd ?? 0));
}

/** One compared wallet's line over the given dates, replayed like yours. */
export function compareLine(
  entry: CompareEntry,
  index: number,
  holdings: Holding[],
  history: Record<string, DailySeries>,
  dates: string[],
): CompareLine {
  // All valued holdings go in, so coverage counts the ones that got no history.
  const replay = replayPortfolio(valued(holdings), history, dates);
  return {
    id: `cmp${index}`,
    address: entry.address,
    label: entry.label,
    color: COMPARE_COLORS[index % COMPARE_COLORS.length],
    values: rebase(replay.values),
    stats: seriesStats(replay.values),
    coveragePct: replay.coveragePct,
    excluded: replay.excluded,
  };
}

/* ---------- Saved list (this browser only) ---------- */

export function parseEntries(raw: unknown): CompareEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: CompareEntry[] = [];
  for (const r of raw) {
    if (!r || typeof r !== 'object') continue;
    const address = String((r as CompareEntry).address ?? '').trim();
    if (!isSolanaAddress(address) || out.some((e) => e.address === address)) continue;
    out.push({ address, label: cleanLabel(String((r as CompareEntry).label ?? ''), address) });
    // One spare, in case the wallet being viewed is also on the saved list.
    if (out.length > MAX_COMPARE) break;
  }
  return out;
}

function load(): CompareEntry[] {
  try { return parseEntries(JSON.parse(localStorage.getItem(STORE_KEY) ?? '[]')); } catch { return []; }
}

function save(entries: CompareEntry[]) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(entries)); } catch { /* private mode */ }
}

export function useCompareList() {
  const [entries, setEntries] = useState<CompareEntry[]>(load);
  const update = (next: CompareEntry[]) => { setEntries(next); save(next); };
  return {
    entries,
    add: (address: string, label: string) =>
      update([...entries, { address: address.trim(), label: cleanLabel(label, address.trim()) }]),
    remove: (address: string) => update(entries.filter((e) => e.address !== address)),
  };
}

/* ---------- Fetching ---------- */

interface WalletData {
  holdings: Holding[];
  history: Record<string, DailySeries>;
  error: string | null;
}

export type CompareState = Record<string, { loading: boolean; error: string | null }>;

/**
 * Lines for each compared wallet over the given dates. Balances are fetched once
 * per wallet; price history again whenever the window changes.
 */
export function useCompare(entries: CompareEntry[], days: number, dates: string[] | null) {
  const portfolios = useRef(new Map<string, Promise<ApiPortfolio>>());
  const [data, setData] = useState<Record<string, WalletData>>({});
  const [loading, setLoading] = useState<Set<string>>(new Set());
  const listKey = entries.map((e) => e.address).join(',');

  useEffect(() => {
    let live = true;
    const want = entries.map((e) => e.address);
    setLoading(new Set(want));
    for (const address of want) {
      let p = portfolios.current.get(address);
      if (!p) {
        p = fetchPortfolio(address, true);
        portfolios.current.set(address, p);
        p.catch(() => portfolios.current.delete(address));
      }
      p.then(async (portfolio): Promise<WalletData> => {
        const holdings = valued(portfolio.holdings);
        const keys = holdings.slice(0, COMPARE_HOLDINGS).map((h) => h.key);
        if (keys.length === 0) return { holdings, history: {}, error: 'This wallet holds no priced tokens.' };
        const h: ApiHistory = await fetchHistory(keys, days);
        const history: Record<string, DailySeries> = {};
        for (const [k, pts] of Object.entries(h.series)) history[k] = toDaily(pts);
        return { holdings, history, error: null };
      })
        .catch((e: Error): WalletData => ({ holdings: [], history: {}, error: e.message || 'Couldn’t read this wallet.' }))
        .then((d) => {
          if (!live) return;
          setData((prev) => ({ ...prev, [`${address}|${days}`]: d }));
          setLoading((prev) => { const n = new Set(prev); n.delete(address); return n; });
        });
    }
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listKey, days]);

  const lines = useMemo(() => {
    if (!dates) return [];
    return entries.flatMap((e, i) => {
      const d = data[`${e.address}|${days}`];
      if (!d || d.error) return [];
      return [compareLine(e, i, d.holdings, d.history, dates)];
    });
  }, [entries, data, days, dates]);

  const state: CompareState = useMemo(() => Object.fromEntries(entries.map((e) => {
    const d = data[`${e.address}|${days}`];
    return [e.address, { loading: loading.has(e.address) && !d, error: d?.error ?? null }];
  })), [entries, data, days, loading]);

  return { lines, state };
}
