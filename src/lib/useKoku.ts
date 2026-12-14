import { useEffect, useMemo, useState } from 'react';
import { fetchHistory, fetchPortfolio, type ApiHistory, type ApiPortfolio } from './api';
import {
  concentration,
  contributions,
  dateRange,
  forwardFill,
  rebase,
  relationship,
  replayPortfolio,
  seriesStats,
  toDaily,
  toUtcDate,
  type DailySeries,
  type Holding,
  type Relationship,
  type SeriesStats,
} from './analytics';
import { BENCHMARKS, type Benchmark, type Slot, type WindowDays } from './benchmarks';

const MAX_HOLDINGS_WITH_HISTORY = 22; // plus 3 benchmarks = the API's limit of 25

export interface ChartRow {
  date: string;
  you: number | null;
  gold: number | null;
  btc: number | null;
  spx: number | null;
}

export interface BenchmarkResult {
  id: Slot;
  label: string;
  /** How the name reads mid-sentence. */
  inSentence: string;
  color: string;
  via: string;
  stats: SeriesStats | null;
  /** Your return minus the benchmark's, in percentage points. */
  edgePts: number | null;
  rel: Relationship;
  /** Why there's no comparison: the price feed failed, or its history starts after the window does. */
  missing: 'error' | 'short' | null;
}

export interface Analysis {
  chart: ChartRow[];
  you: SeriesStats | null;
  benchmarks: BenchmarkResult[];
  coveragePct: number;
  excluded: string[];
  movers: ReturnType<typeof contributions>;
  firstDate: string;
  /** Daily closing price of each holding over the window, one value per chart row. */
  prices: Record<string, (number | null)[]>;
}

type Status = 'idle' | 'loading' | 'ready' | 'error';

export function useKoku(address: string | null, days: WindowDays, references: Benchmark[] = BENCHMARKS) {
  const [portfolio, setPortfolio] = useState<ApiPortfolio | null>(null);
  const [history, setHistory] = useState<ApiHistory | null>(null);
  const [status, setStatus] = useState<Status>('idle');
  const [historyLoading, setHistoryLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyTry, setHistoryTry] = useState(0);

  // 1. Holdings and PnL for the address.
  useEffect(() => {
    setPortfolio(null);
    setHistory(null);
    setError(null);
    if (!address) { setStatus('idle'); return; }
    let live = true;
    setStatus('loading');
    fetchPortfolio(address)
      .then((p) => { if (live) { setPortfolio(p); setStatus('ready'); } })
      .catch((e: Error) => { if (live) { setError(e.message); setStatus('error'); } });
    return () => { live = false; };
  }, [address]);

  const holdings: Holding[] = useMemo(
    () => (portfolio?.holdings ?? [])
      .filter((h) => (h.valueUsd ?? 0) > 0)
      .sort((a, b) => (b.valueUsd ?? 0) - (a.valueUsd ?? 0)),
    [portfolio],
  );

  // 2. Price history for the window: top holdings plus the benchmarks.
  const historyKeys = useMemo(() => {
    const keys = new Set<string>();
    holdings.slice(0, MAX_HOLDINGS_WITH_HISTORY).forEach((h) => keys.add(h.key));
    references.forEach((b) => keys.add(b.key));
    return [...keys];
  }, [holdings, references]);

  useEffect(() => {
    if (!portfolio) return;
    let live = true;
    setHistoryLoading(true);
    setHistoryError(null);
    fetchHistory(historyKeys, days)
      .then((h) => { if (live) setHistory(h); })
      .catch((e: Error) => { if (live) setHistoryError(e.message || 'Price history didn’t load.'); })
      .finally(() => { if (live) setHistoryLoading(false); });
    return () => { live = false; };
  }, [portfolio, historyKeys, days, historyTry]);

  // 3. The maths.
  const analysis: Analysis | null = useMemo(() => {
    // While a new window loads, don't run the old window's prices under the new label.
    if (!history || history.days !== days || holdings.length === 0) return null;
    // A reference was just swapped: wait for its prices rather than show it as missing.
    if (references.some((b) => !(b.key in history.series) && !(b.key in (history.errors ?? {})))) return null;
    const daily: Record<string, DailySeries> = {};
    for (const [k, pts] of Object.entries(history.series)) daily[k] = toDaily(pts);

    const end = toUtcDate(Date.now());
    const start = toUtcDate(Date.now() - (days - 1) * 86_400_000);
    const dates = dateRange(start, end);

    const replay = replayPortfolio(holdings, daily, dates);
    const youIdx = rebase(replay.values);
    const you = seriesStats(replay.values);

    const benchValues: Record<string, (number | null)[]> = {};
    const benchmarks: BenchmarkResult[] = references.map((b) => {
      const raw = daily[b.key] ? forwardFill(daily[b.key], dates) : dates.map(() => null);
      // A benchmark whose history starts after the window does would start its
      // line at $100 partway through and compare a shorter stretch, so leave it out.
      const firstIdx = raw.findIndex((v) => v !== null);
      const missing: BenchmarkResult['missing'] = !daily[b.key] || firstIdx < 0 ? 'error' : firstIdx > 2 ? 'short' : null;
      const filled = missing ? dates.map(() => null) : raw;
      benchValues[b.id] = filled;
      const stats = seriesStats(filled);
      return {
        id: b.id,
        label: b.label,
        inSentence: b.inSentence,
        color: b.color,
        via: b.via,
        stats,
        edgePts: you && stats ? you.totalReturnPct - stats.totalReturnPct : null,
        rel: relationship(replay.values, filled),
        missing,
      };
    });

    const idx = {
      gold: rebase(benchValues.gold),
      btc: rebase(benchValues.btc),
      spx: rebase(benchValues.spx),
    };
    const chart: ChartRow[] = dates.map((date, i) => ({
      date,
      you: youIdx[i],
      gold: idx.gold[i],
      btc: idx.btc[i],
      spx: idx.spx[i],
    }));

    return {
      chart,
      you,
      benchmarks,
      coveragePct: replay.coveragePct,
      excluded: replay.excluded,
      movers: contributions(holdings, daily, dates),
      firstDate: start,
      prices: Object.fromEntries(holdings.filter((h) => daily[h.key]).map((h) => [h.key, forwardFill(daily[h.key], dates)])),
    };
  }, [history, holdings, days, references]);

  return {
    status,
    error,
    portfolio,
    holdings,
    concentration: useMemo(() => concentration(holdings), [holdings]),
    analysis,
    historyLoading,
    historyError,
    retryHistory: () => setHistoryTry((n) => n + 1),
  };
}
