// How Koku words a comparison. "Beat" reads as a win, so it is only used when
// the portfolio is up; a portfolio that fell less than something "lost less".
const join = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * One sentence on how a portfolio did against its references.
 * `ahead` and `behind` are names as they read mid-sentence ("gold", "the S&P 500").
 */
export function verdictLine(youPct: number, ahead: string[], behind: string[], who: 'You' | 'It' = 'You'): string {
  if (ahead.length + behind.length === 0) return '';
  const up = youPct >= 0;
  if (behind.length === 0) return `${who} ${up ? 'beat' : 'lost less than'} ${join(ahead)}.`;
  const better = `${cap(join(behind))}${behind.length > 2 ? ' all' : ''} ${up ? 'did better' : 'held up better'}`;
  if (ahead.length === 0) return `${better} over the same period.`;
  return up
    ? `${who} beat ${join(ahead)}, but trailed ${join(behind)}.`
    : `${who} lost less than ${join(ahead)}, but ${join(behind)} held up better.`;
}

/** The same, in a few words, for the share card and tab titles. */
export function verdictShort(youPct: number, ahead: string[], behind: string[]): string {
  if (ahead.length + behind.length === 0) return '';
  if (ahead.length === 0) return behind.length >= 3 ? `Trailed all ${behind.length === 3 ? 'three' : behind.length}` : `Trailed ${join(behind)}`;
  return `${youPct >= 0 ? 'Beat' : 'Lost less than'} ${join(ahead)}`;
}
