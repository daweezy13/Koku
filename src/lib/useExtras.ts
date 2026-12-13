import { useEffect, useMemo, useState } from 'react';
import { fetchRegret, fetchRivals, type ApiPortfolio, type ApiRegret, type ApiRivals } from './api';
import { rankAgainst, type RivalRank } from './rivals';
import { isStable } from './analytics';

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
