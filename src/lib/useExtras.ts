import { useEffect, useMemo, useState } from 'react';
import { fetchCategories, fetchRegret, fetchRivals, type ApiHolding, type ApiPortfolio, type ApiRegret, type ApiRivals } from './api';
import { rankAgainst, type RivalRank } from './rivals';
import { isStable } from './analytics';
import { localType, type CoinType } from './coinTypes';

type Load<T> = { data: T | null; error: string | null; loading: boolean };

export function useRegret(address: string | null, held: string[] = []): Load<ApiRegret> {
  const [state, setState] = useState<Load<ApiRegret>>({ data: null, error: null, loading: false });
  const heldKey = held.join(',');
  useEffect(() => {
    if (!address) return;
    let live = true;
    setState({ data: null, error: null, loading: true });
    fetchRegret(address, heldKey ? heldKey.split(',') : [])
      .then((data) => live && setState({ data, error: null, loading: false }))
      .catch((e: Error) => live && setState({ data: null, error: e.message, loading: false }));
    return () => { live = false; };
  }, [address, heldKey]);
  return state;
}

/**
 * Each holding's coin type, keyed by holding key. SOL and stablecoins are known
 * here; the rest come from Coingecko's categories. Missing types stay null.
 */
export function useCoinTypes(holdings: ApiHolding[] | null): { typeOf: (key: string) => CoinType | null; loading: boolean } {
  const ask = useMemo(
    () => (holdings ?? []).filter((h) => (h.valueUsd ?? 0) > 0 && !localType(h))
      .sort((a, b) => (b.valueUsd ?? 0) - (a.valueUsd ?? 0)).slice(0, 24),
    [holdings],
  );
  const askKey = ask.map((h) => `${h.mint}:${h.coinId ?? ''}`).join(',');
  const [fetched, setFetched] = useState<Map<string, CoinType> | null>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!ask.length) { setFetched(new Map()); return; }
    let live = true;
    setLoading(true);
    fetchCategories(ask.map((h) => ({ mint: h.mint, coinId: h.coinId })))
      .then((r) => live && setFetched(new Map(r.tokens.map((t) => [t.mint, t.type]))))
      .catch(() => live && setFetched(new Map()))
      .finally(() => live && setLoading(false));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [askKey]);
  const typeOf = useMemo(() => {
    const byKey = new Map((holdings ?? []).map((h) => [h.key, localType(h) ?? fetched?.get(h.mint) ?? null]));
    return (key: string) => byKey.get(key) ?? null;
  }, [holdings, fetched]);
  return { typeOf, loading };
}

const CASHLIKE = new Set(['SOL', 'WSOL']);
const MAX_RIVAL_TOKENS = 6;

export function useRivals(address: string | null, portfolio: ApiPortfolio | null) {
  const tokens = useMemo(() => {
    const pnl = portfolio?.pnl;
    if (!pnl || 'error' in pnl) return [];
    return pnl.tokens
      .filter((t) => !CASHLIKE.has(t.symbol.toUpperCase()) && !isStable(t.symbol) && (t.boughtUsd ?? 0) > 0)
      .sort((a, b) => (b.boughtUsd ?? 0) - (a.boughtUsd ?? 0))
      .slice(0, MAX_RIVAL_TOKENS);
  }, [portfolio]);

  const [raw, setRaw] = useState<Load<ApiRivals>>({ data: null, error: null, loading: false });
  const mintsKey = tokens.map((t) => t.mint).join(',');
  useEffect(() => {
    if (!mintsKey) return;
    let live = true;
    setRaw({ data: null, error: null, loading: true });
    fetchRivals(mintsKey.split(','))
      .then((data) => live && setRaw({ data, error: null, loading: false }))
      .catch((e: Error) => live && setRaw({ data: null, error: e.message, loading: false }));
    return () => { live = false; };
  }, [mintsKey]);

  const ranks: RivalRank[] = useMemo(() => {
    if (!raw.data || !address) return [];
    return tokens
      .filter((t) => raw.data!.rivals[t.mint]?.length)
      .map((t) => rankAgainst(address, t, raw.data!.rivals[t.mint]));
  }, [raw.data, tokens, address]);

  const missing = useMemo(
    () => (raw.data ? tokens.filter((t) => !raw.data!.rivals[t.mint]?.length).map((t) => t.symbol) : []),
    [raw.data, tokens],
  );

  return { ranks, loading: raw.loading, error: raw.error, asked: tokens.length, missing };
}
