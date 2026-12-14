// The "Next · 2 of 5" cards walk a first-time visitor through the tabs once.
// They show until every tab has been seen and the visitor moves on, or until
// they close them, and come back when the visitor takes the tour again.
// State lives in this browser only.
import { useCallback, useSyncExternalStore } from 'react';

export interface Walk { done: boolean; seen: string[] }

const KEY = 'koku.walk.v1';
const EVENT = 'koku:walk';
const FRESH: Walk = { done: false, seen: [] };

export function parseWalk(raw: unknown): Walk {
  if (!raw || typeof raw !== 'object') return FRESH;
  const r = raw as Record<string, unknown>;
  const seen = Array.isArray(r.seen) ? r.seen.filter((s): s is string => typeof s === 'string').slice(0, 20) : [];
  return { done: r.done === true, seen };
}

/** Mark a tab as seen. */
export function visit(w: Walk, tab: string): Walk {
  return w.done || w.seen.includes(tab) ? w : { ...w, seen: [...w.seen, tab] };
}

/** True once every tab has been seen, so leaving the current one ends the walk. */
export function walkComplete(w: Walk, tabs: readonly string[]): boolean {
  return tabs.every((t) => w.seen.includes(t));
}

let cache: { raw: string | null; walk: Walk } | null = null;
function read(): Walk {
  let raw: string | null = null;
  try { raw = localStorage.getItem(KEY); } catch { /* storage blocked */ }
  if (cache && cache.raw === raw) return cache.walk;
  let walk = FRESH;
  try { walk = parseWalk(raw ? JSON.parse(raw) : null); } catch { /* bad value: start fresh */ }
  cache = { raw, walk };
  return walk;
}
function write(w: Walk) {
  try { localStorage.setItem(KEY, JSON.stringify(w)); } catch { cache = { raw: null, walk: w }; }
  window.dispatchEvent(new Event(EVENT));
}
function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener('storage', cb);
  return () => { window.removeEventListener(EVENT, cb); window.removeEventListener('storage', cb); };
}

/** Start the walk over, for "Take the tour". */
export function restartWalk() { write(FRESH); }

export function useWalk() {
  const walk = useSyncExternalStore(subscribe, read, () => FRESH);
  const see = useCallback((tab: string) => { const w = read(); const n = visit(w, tab); if (n !== w) write(n); }, []);
  const finish = useCallback(() => { const w = read(); if (!w.done) write({ ...w, done: true }); }, []);
  return { active: !walk.done, walk, see, finish };
}
