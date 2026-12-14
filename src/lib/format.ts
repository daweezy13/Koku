const usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const usd2 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 });

export function usd(n: number | null | undefined, opts: { compact?: boolean } = {}): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '–';
  if (opts.compact && Math.abs(n) >= 10_000) return '$' + compact.format(n);
  return Math.abs(n) >= 1000 ? usd0.format(n) : usd2.format(n);
}

export function signedUsd(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '–';
  if (Math.abs(n) < 0.005) return '$0.00';
  return (n >= 0 ? '+' : '−') + usd(Math.abs(n), { compact: true });
}

export function pct(n: number | null | undefined, digits = 1, signed = true): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '–';
  const s = Math.abs(n).toFixed(digits) + '%';
  // A value that rounds to zero carries no sign, so it never reads as −0.0%.
  if (Number(s.slice(0, -1)) === 0) return s;
  if (!signed) return (n < 0 ? '−' : '') + s;
  return (n >= 0 ? '+' : '−') + s;
}

export function amount(n: number): string {
  if (n >= 1000) return compact.format(n);
  if (n >= 1) return n.toFixed(2);
  return n.toPrecision(3);
}

export function shortAddress(a: string): string {
  return a.length > 10 ? `${a.slice(0, 4)}…${a.slice(-4)}` : a;
}

export function tone(n: number | null | undefined): 'up' | 'down' | 'flat' {
  if (n === null || n === undefined || !Number.isFinite(n) || Math.abs(n) < 0.05) return 'flat';
  return n > 0 ? 'up' : 'down';
}

/** A token price, keeping significant digits for tiny memecoin prices. */
export function price(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return '–';
  if (Math.abs(n) >= 1) return usd(n);
  if (n === 0) return '$0';
  return '$' + n.toPrecision(3).replace(/(\.\d*?[1-9])0+$/, '$1');
}
