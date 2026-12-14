import { useState, type FormEvent } from 'react';
import { addError, MAX_COMPARE, type CompareEntry, type CompareLine, type CompareState } from '../lib/compare';
import type { Analysis } from '../lib/useKoku';
import { YOU_COLOR } from '../lib/benchmarks';
import { pct, shortAddress, tone, usd } from '../lib/format';
import { CardHead } from './Dashboard';

interface Row { key: string; label: string; sub?: string; color: string; ret: number | null; you?: boolean; bench?: boolean }

interface Props {
  analysis: Analysis;
  windowLong: string;
  own: string;
  entries: CompareEntry[];
  lines: CompareLine[];
  state: CompareState;
  /** A starting amount, when the person set one: rows then show dollars too. */
  stake: number | null;
  onAdd: (address: string, label: string) => void;
  onRemove: (address: string) => void;
}

/** Everyone on the chart, ranked by % return over the window, plus the form to add a wallet. */
export default function Compare({ analysis, windowLong, own, entries, lines, state, stake, onAdd, onRemove }: Props) {
  const [address, setAddress] = useState('');
  const [label, setLabel] = useState('');
  const [error, setError] = useState<string | null>(null);

  const rows: Row[] = [
    { key: 'you', label: 'You', color: YOU_COLOR, ret: analysis.you?.totalReturnPct ?? null, you: true },
    ...entries.map((e) => {
      const line = lines.find((l) => l.address === e.address);
      const st = state[e.address];
      return {
        key: e.address,
        label: e.label,
        sub: st?.loading ? 'Loading…' : st?.error ? 'Couldn’t load this wallet' : line && !line.stats ? 'No price history for this period' : shortAddress(e.address),
        color: line?.color ?? 'var(--text-3)',
        ret: line?.stats?.totalReturnPct ?? null,
      };
    }),
    ...analysis.benchmarks.map((b) => ({ key: b.id, label: b.label, color: b.color, ret: b.stats?.totalReturnPct ?? null, bench: true })),
  ];
  const ranked = [...rows].sort((a, b) => (b.ret ?? -Infinity) - (a.ret ?? -Infinity));
  const counted = ranked.filter((r) => r.ret !== null);
  const maxAbs = Math.max(1, ...counted.map((r) => Math.abs(r.ret as number)));
  const yourPlace = counted.findIndex((r) => r.you) + 1;
  const thin = lines.filter((l) => l.stats && l.coveragePct < 90);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const err = addError(address, entries, own);
    if (err) { setError(err); return; }
    onAdd(address, label);
    setAddress('');
    setLabel('');
    setError(null);
  };

  return (
    <section className="card compare">
      <CardHead
        title={stake === null ? 'Where each one ended up' : `Where each ${usd(stake)} ended up`}
        note={yourPlace > 0 ? `You’re ${ordinal(yourPlace)} of ${counted.length} over ${windowLong}, by % return.` : `Ranked by % return over ${windowLong}.`}
      />
      <ol className="standings">
        {ranked.map((r, i) => (
          <li key={r.key} className={`${r.you ? 'is-you' : ''} ${r.bench ? 'is-bench' : ''}`} style={{ animationDelay: `${i * 40}ms` }}>
            <span className="place">{r.ret === null ? '–' : counted.indexOf(r) + 1}</span>
            <span className="who-cell">
              <i style={{ background: r.color }} />
              <span>
                <b>{r.label}</b>
                {r.sub && <small>{r.sub}</small>}
              </span>
            </span>
            <span className="bar-wrap">
              {r.ret !== null && <span className={`bar grow ${r.ret >= 0 ? 'up' : 'down'}`} style={{ width: `${(Math.abs(r.ret) / maxAbs) * 100}%` }} />}
            </span>
            <span className={`num ${tone(r.ret)}`}>{pct(r.ret)}{stake !== null && r.ret !== null && <small className="num-sub">{usd(stake * (1 + r.ret / 100))}</small>}</span>
            {!r.you && !r.bench
              ? <button className="icon-btn" onClick={() => onRemove(r.key)} aria-label={`Remove ${r.label}`} title="Remove">×</button>
              : <span />}
          </li>
        ))}
      </ol>

      {entries.length < MAX_COMPARE ? (
        <form className="compare-add" onSubmit={submit}>
          <input
            value={address}
            onChange={(e) => { setAddress(e.target.value); setError(null); }}
            placeholder="Paste any Solana wallet address"
            spellCheck={false}
            autoComplete="off"
            aria-label="Wallet to compare"
          />
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Name (optional)"
            maxLength={24}
            aria-label="Name for this wallet"
            className="compare-name"
          />
          <button className="btn btn-ghost sm" type="submit">Add to compare</button>
        </form>
      ) : (
        <p className="footnote">You can compare up to {MAX_COMPARE} wallets. Remove one to add another.</p>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}

      <p className="footnote">
        Each wallet is measured like yours, using what it holds today for the whole period. This shows whose portfolio did better, not who traded better. Wallets you add are saved in this browser.
        {thin.length > 0 && <> For {thin.map((l) => l.label).join(', ')}, only part of the portfolio has price history for the whole period.</>}
      </p>
    </section>
  );
}

function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
