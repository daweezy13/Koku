// A Koku profile lives in this browser only: a display name, saved wallets
// and a default window. There is no account, password or server copy, and
// nothing here is ever sent anywhere.
import { useCallback, useEffect, useState } from 'react';
import { WINDOWS, type WindowDays } from './benchmarks';
import { isSolanaAddress } from './wallet';

export interface SavedWallet { address: string; label: string }
export interface Profile { name: string; wallets: SavedWallet[]; days: WindowDays; createdAt: number }

const KEY = 'koku.profile.v1';
const TOUR_KEY = 'koku.tour.v1';
const EVENT = 'koku:profile';
export const MAX_WALLETS = 10;

/** Accept only well-formed data, so a hand-edited or old value can't break the app. */
export function parseProfile(raw: unknown): Profile | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const name = typeof r.name === 'string' ? r.name.trim().slice(0, 40) : '';
  if (!name) return null;
  const seen = new Set<string>();
  const wallets: SavedWallet[] = [];
  for (const w of Array.isArray(r.wallets) ? r.wallets : []) {
    const a = typeof w?.address === 'string' ? w.address.trim() : '';
    if (!isSolanaAddress(a) || seen.has(a)) continue;
    seen.add(a);
    const label = typeof w.label === 'string' && w.label.trim() ? w.label.trim().slice(0, 30) : `Wallet ${wallets.length + 1}`;
    wallets.push({ address: a, label });
    if (wallets.length >= MAX_WALLETS) break;
  }
  const days = (WINDOWS.find((x) => x.days === r.days)?.days ?? 90) as WindowDays;
  const createdAt = typeof r.createdAt === 'number' ? r.createdAt : Date.now();
  return { name, wallets, days, createdAt };
}

export function loadProfile(): Profile | null {
  try { return parseProfile(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { return null; }
}

export function storeProfile(p: Profile | null) {
  try {
    if (p) localStorage.setItem(KEY, JSON.stringify(p)); else localStorage.removeItem(KEY);
  } catch { /* storage blocked: the profile lasts for this visit only */ }
  window.dispatchEvent(new Event(EVENT));
}

/** The profile, kept in step across every component and tab that uses it. */
export function useProfile(): [Profile | null, (p: Profile | null) => void] {
  const [profile, setProfile] = useState<Profile | null>(() => loadProfile());
  useEffect(() => {
    const sync = () => setProfile(loadProfile());
    window.addEventListener(EVENT, sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener(EVENT, sync); window.removeEventListener('storage', sync); };
  }, []);
  const save = useCallback((p: Profile | null) => { const clean = p ? parseProfile(p) : null; setProfile(clean); storeProfile(clean); }, []);
  return [profile, save];
}

export function addWallet(p: Profile, address: string, label?: string): Profile {
  if (p.wallets.some((w) => w.address === address)) return p;
  return { ...p, wallets: [...p.wallets, { address, label: label?.trim() || `Wallet ${p.wallets.length + 1}` }].slice(0, MAX_WALLETS) };
}

export const initials = (name: string) =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || 'K';

export function tourSeen(): boolean { try { return localStorage.getItem(TOUR_KEY) === '1'; } catch { return false; } }
export function markTourSeen() { try { localStorage.setItem(TOUR_KEY, '1'); } catch { /* ignore */ } }
