import type { ReactNode } from 'react';
import type { useKoku, Analysis, BenchmarkResult } from '../lib/useKoku';
import { WINDOWS, YOU_COLOR, type WindowDays } from '../lib/benchmarks';
import { amount, pct, shortAddress, signedUsd, tone, usd } from '../lib/format';
import RaceChart from './RaceChart';
import PaperHands, { useRegretSummary } from './PaperHands';
import Rivals from './Rivals';
import { useRegret, useRivals } from '../lib/useExtras';
import type { RegretSummary } from '../lib/regret';

type State = ReturnType<typeof useKoku>;

interface Props {
  address: string;
  days: WindowDays;
  onDays: (d: WindowDays) => void;
  state: State;
}

export default function Dashboard({ address, days, onDays, state }: Props) {
  const { status, error, portfolio, holdings, analysis, historyLoading, concentration } = state;
  const regret = useRegret(status === 'ready' ? address : null);
  const summary = useRegretSummary(regret.data);
  const rivals = useRivals(address, portfolio);

  if (status === 'loading') return <Loading label="Reading the wallet on Solana" />;
  if (status === 'error') return <Problem message={error ?? 'Something went wrong.'} />;
  if (!portfolio) return null;
  if (holdings.length === 0) {
    return (
      <div className="dash">
        <Problem message={`${shortAddress(address)} holds no priced tokens on Solana worth over $1 right now.`} />
        <PaperHands regret={regret} summary={summary} holdings={portfolio.holdings} />
        <Rivals {...rivals} />
      </div>
    );
  }

  const windowLabel = WINDOWS.find((w) => w.days === days)!.label;

  return (
    <div className="dash">
      <section className="hero-card">
        <div className="hero-top">
          <div>
            <p className="eyebrow">Wallet {shortAddress(address)}</p>
            <div className="networth">{usd(portfolio.totalValueUsd ?? holdings.reduce((a, h) => a + (h.valueUsd ?? 0), 0))}</div>
          </div>
          <WindowPicker days={days} onDays={onDays} />
        </div>
        {analysis ? <Verdict analysis={analysis} windowLabel={windowLabel} /> : <Loading label="Lining up the price history" inline />}
        {analysis && <ShareButton analysis={analysis} days={days} windowLabel={windowLabel} summary={summary} />}
      </section>

      {analysis && (
        <>
          <section className="scoreboard">
            {analysis.benchmarks.map((b) => <ScoreCard key={b.id} b={b} you={analysis.you?.totalReturnPct ?? null} />)}
          </section>

          <section className={`card ${historyLoading ? 'is-refreshing' : ''}`}>
            <CardHead title="The race" note={`What $100 in each became over ${windowLabel}, holding today’s mix the whole time.`} />
            <RaceChart rows={analysis.chart} />
            {analysis.coveragePct < 99.5 && (
              <p className="footnote">
                {pct(analysis.coveragePct, 0, false)} of your value has price history for the whole window.
                {analysis.excluded.length > 0 && <> Not in the line: {analysis.excluded.slice(0, 6).join(', ')}{analysis.excluded.length > 6 ? ` and ${analysis.excluded.length - 6} more` : ''}.</>}
              </p>
            )}
          </section>

          <PaperHands regret={regret} summary={summary} holdings={portfolio.holdings} />
          <Rivals {...rivals} />

          <div className="grid-2">
            <RiskPanel analysis={analysis} concentration={concentration} />
            <Movers analysis={analysis} windowLabel={windowLabel} />
          </div>
        </>
      )}

      <div className="grid-2">
        <Holdings state={state} />
        <Pnl state={state} />
      </div>
    </div>
  );
}

function WindowPicker({ days, onDays }: { days: WindowDays; onDays: (d: WindowDays) => void }) {
  return (
    <div className="pills" role="tablist" aria-label="Time window">
      {WINDOWS.map((w) => (
        <button key={w.days} role="tab" aria-selected={w.days === days} className={w.days === days ? 'on' : ''} onClick={() => onDays(w.days)}>
          {w.label}
        </button>
      ))}
    </div>
  );
}

function Verdict({ analysis, windowLabel }: { analysis: Analysis; windowLabel: string }) {
  const you = analysis.you;
  if (!you) return <p className="verdict-sub">Not enough price history in this window to compare. Try a shorter one.</p>;
  const beat = analysis.benchmarks.filter((b) => b.edgePts !== null && b.edgePts > 0).map((b) => b.label);
  const lost = analysis.benchmarks.filter((b) => b.edgePts !== null && b.edgePts <= 0).map((b) => b.label);
  const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

  let line: string;
  if (lost.length === 0) line = `It beat ${list(beat)}. Clean sweep.`;
  else if (beat.length === 0) line = `${list(lost)} all did better. Tough stretch.`;
  else line = `It beat ${list(beat)}, and lost to ${list(lost)}.`;

  return (
    <div className="verdict">
      <h1 className="display">
        Over {windowLabel}, your bag <span className={tone(you.totalReturnPct)}>{you.totalReturnPct >= 0 ? 'gained' : 'lost'} {pct(Math.abs(you.totalReturnPct), 1, false)}</span>.
      </h1>
      <p className="verdict-sub">{line}</p>
    </div>
  );
}

function ShareButton({ analysis, days, windowLabel, summary }: { analysis: Analysis; days: WindowDays; windowLabel: string; summary: RegretSummary | null }) {
  if (!analysis.you) return null;
  const q = new URLSearchParams();
  q.set('d', String(days));
  q.set('r', analysis.you.totalReturnPct.toFixed(1));
  for (const b of analysis.benchmarks) if (b.edgePts !== null) q.set(b.id, b.edgePts.toFixed(1));
  const paperCost = summary ? summary.costUsd - summary.savedUsd : null;
  if (paperCost !== null && summary!.verdicts.length > 0) q.set('ph', Math.round(paperCost).toString());
  const cardUrl = `${window.location.origin}/s?${q.toString()}`;
  const won = analysis.benchmarks.filter((b) => b.edgePts !== null && b.edgePts > 0).length;
  const lines = [
    `My Solana bag ${analysis.you.totalReturnPct >= 0 ? 'made' : 'lost'} ${pct(Math.abs(analysis.you.totalReturnPct), 1, false)} over ${windowLabel} and beat ${won} of 3: gold, Bitcoin and the S&P 500.`,
  ];
  if (paperCost !== null && summary!.verdicts.length > 0 && paperCost > 0) lines.push(`Paper hands tax: ${usd(paperCost, { compact: true })}.`);
  lines.push('Race your wallet on Koku.');
  const href = `https://x.com/intent/post?text=${encodeURIComponent(lines.join(' '))}&url=${encodeURIComponent(cardUrl)}`;
  return (
    <div className="share-row">
      <a className="btn share" href={href} target="_blank" rel="noopener noreferrer">
        <XMark /> Post your scorecard
      </a>
      <a className="btn btn-quiet sm" href={`/api/card?${q.toString()}`} target="_blank" rel="noopener noreferrer">Preview card</a>
    </div>
  );
}

function XMark() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path d="M18.9 2H22l-6.8 7.8L23 22h-6.2l-4.8-6.3L6.4 22H3.3l7.3-8.3L1 2h6.3l4.4 5.8L18.9 2Zm-1.1 18h1.7L6.3 3.9H4.5L17.8 20Z" />
    </svg>
  );
}

function ScoreCard({ b, you }: { b: BenchmarkResult; you: number | null }) {
  const won = b.edgePts !== null && b.edgePts > 0;
  return (
    <div className="score-card" style={{ ['--accent' as string]: b.color }}>
      <div className="score-head">
        <span className="dot" />
        <span className="score-name">vs {b.label}</span>
        {b.edgePts !== null && <span className={`badge ${won ? 'win' : 'loss'}`}>{won ? 'You won' : 'You lost'}</span>}
      </div>
      <div className={`score-edge ${tone(b.edgePts)}`}>{b.edgePts === null ? '–' : `${pct(b.edgePts, 1)}`}<small> pts</small></div>
      <div className="score-meta">
        <span>{b.label} {pct(b.stats?.totalReturnPct)}</span>
        <span>You {pct(you)}</span>
      </div>
      <div className="score-rel">
        <Stat k="Beta" v={b.rel.beta === null ? '–' : b.rel.beta.toFixed(2)} hint={`How much your bag moved for each 1% move in ${b.label}.`} />
        <Stat k="Correlation" v={b.rel.correlation === null ? '–' : b.rel.correlation.toFixed(2)} hint="1 means you move in lockstep, 0 means unrelated." />
      </div>
      <p className="score-via">via {b.via}</p>
    </div>
  );
}

function Stat({ k, v, hint }: { k: string; v: string; hint: string }) {
  return (
    <div className="stat" title={hint}>
      <span>{k}</span>
      <b>{v}</b>
    </div>
  );
}

function RiskPanel({ analysis, concentration }: { analysis: Analysis; concentration: State['concentration'] }) {
  const rows: { label: string; you: SeriesKey; hint: string; fmt: (n: number | null | undefined) => string; better: 'high' | 'low' }[] = [
    { label: 'Return', you: 'totalReturnPct', hint: 'Start to end of the window.', fmt: (n) => pct(n), better: 'high' },
    { label: 'Volatility', you: 'annualizedVolPct', hint: 'How bumpy the ride was, per year.', fmt: (n) => pct(n, 0, false), better: 'low' },
    { label: 'Worst drop', you: 'maxDrawdownPct', hint: 'Biggest fall from a high before recovering.', fmt: (n) => pct(n), better: 'high' },
    { label: 'Sharpe', you: 'sharpe', hint: 'Return per unit of bumpiness. Above 1 is good.', fmt: (n) => (n === null || n === undefined ? '–' : n.toFixed(2)), better: 'high' },
    { label: 'Worst day', you: 'worstDayPct', hint: 'The single worst day in the window.', fmt: (n) => pct(n), better: 'high' },
  ];
  const cols = [{ label: 'You', color: YOU_COLOR, stats: analysis.you }, ...analysis.benchmarks.map((b) => ({ label: b.label, color: b.color, stats: b.stats }))];

  return (
    <section className="card">
      <CardHead title="Risk, side by side" note="Hover a row for what it means. Best in each row is lit." />
      <div className="risk-table" role="table">
        <div className="risk-row head" role="row">
          <span role="columnheader" />
          {cols.map((c) => <span key={c.label} role="columnheader"><i style={{ background: c.color }} />{c.label}</span>)}
        </div>
        {rows.map((r) => {
          const vals = cols.map((c) => (c.stats ? (c.stats[r.you] as number | null) : null));
          const defined = vals.filter((v): v is number => v !== null);
          const best = defined.length ? (r.better === 'high' ? Math.max(...defined) : Math.min(...defined)) : null;
          return (
            <div className="risk-row" role="row" key={r.label} title={r.hint}>
              <span role="rowheader">{r.label}</span>
              {vals.map((v, i) => <span key={i} role="cell" className={v !== null && v === best ? 'best' : ''}>{r.fmt(v)}</span>)}
            </div>
          );
        })}
      </div>
      <div className="conc">
        <Stat k="Biggest holding" v={concentration.topSymbol ? `${concentration.topSymbol} ${pct(concentration.topSharePct, 0, false)}` : '–'} hint="Share of your value in your largest position." />
        <Stat k="Effective holdings" v={concentration.effectiveHoldings.toFixed(1)} hint="How many equal-sized positions your mix behaves like. Higher is more spread out." />
        <Stat k="In stablecoins" v={pct(concentration.stableSharePct, 0, false)} hint="Dry powder: value parked in dollar-pegged tokens." />
      </div>
    </section>
  );
}

type SeriesKey = 'totalReturnPct' | 'annualizedVolPct' | 'maxDrawdownPct' | 'sharpe' | 'worstDayPct';

function Movers({ analysis, windowLabel }: { analysis: Analysis; windowLabel: string }) {
  const movers = analysis.movers;
  const top = [...movers.slice(0, 4), ...movers.slice(-3).filter((m) => !movers.slice(0, 4).includes(m))];
  const maxAbs = Math.max(1, ...top.map((m) => Math.abs(m.contributionUsd)));
  return (
    <section className="card">
      <CardHead title="Who carried the bag" note={`Dollars each holding added or cost you over ${windowLabel}, at today’s size.`} />
      {top.length === 0 ? <p className="muted">No holdings with a full price history in this window.</p> : (
        <ul className="movers">
          {top.map((m) => (
            <li key={m.symbol}>
              <span className="sym">{m.symbol}</span>
              <span className="bar-wrap">
                <span className={`bar ${m.contributionUsd >= 0 ? 'up' : 'down'}`} style={{ width: `${(Math.abs(m.contributionUsd) / maxAbs) * 100}%` }} />
              </span>
              <span className={`num ${tone(m.contributionUsd)}`}>{signedUsd(m.contributionUsd)}</span>
              <span className={`num small ${tone(m.returnPct)}`}>{pct(m.returnPct, 0)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Holdings({ state }: { state: State }) {
  const total = state.holdings.reduce((a, h) => a + (h.valueUsd ?? 0), 0);
  return (
    <section className="card">
      <CardHead title="Holdings" note={`${state.holdings.length} tokens on Solana`} />
      <div className="holdings">
        {state.holdings.slice(0, 25).map((h) => {
          const share = total > 0 ? ((h.valueUsd ?? 0) / total) * 100 : 0;
          const change = state.portfolio?.holdings.find((x) => x.key === h.key)?.change24hPct ?? null;
          return (
            <div className="holding" key={h.key}>
              <div className="h-main">
                <b>{h.symbol}</b>
                <span className="muted">{amount(h.amount)} · {usd(h.priceUsd)}</span>
              </div>
              <div className="h-alloc"><span style={{ width: `${share}%` }} /></div>
              <div className="h-val">
                <b>{usd(h.valueUsd, { compact: true })}</b>
                <span className={tone(change)}>{pct(change)} 24h</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Pnl({ state }: { state: State }) {
  const pnl = state.portfolio?.pnl;
  if (!pnl) return null;
  if ('error' in pnl) {
    return (
      <section className="card">
        <CardHead title="Trading PnL" note="From your swaps on Solana" />
        <p className="muted">Trading PnL isn’t available for this wallet right now.</p>
      </section>
    );
  }
  const ranked = [...pnl.tokens]
    .map((t) => ({ ...t, total: (t.realizedUsd ?? 0) + (t.unrealizedUsd ?? 0) }))
    .sort((a, b) => b.total - a.total);
  const best = ranked.slice(0, 3);
  const worst = ranked.slice(-3).reverse().filter((t) => !best.includes(t) && t.total < 0);
  return (
    <section className="card">
      <CardHead title="Trading PnL" note="Coingecko’s read of every buy and sell this wallet made on Solana" />
      <div className="pnl-top">
        <Big label="Realized" value={pnl.realizedUsd} />
        <Big label="Unrealized" value={pnl.unrealizedUsd} />
      </div>
      <PnlList title="Best trades" rows={best} />
      {worst.length > 0 && <PnlList title="Worst trades" rows={worst} />}
    </section>
  );
}

function Big({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="big">
      <span>{label}</span>
      <b className={tone(value)}>{signedUsd(value)}</b>
    </div>
  );
}

function PnlList({ title, rows }: { title: string; rows: { symbol: string; total: number; boughtUsd: number | null }[] }) {
  if (rows.length === 0) return null;
  return (
    <div className="pnl-list">
      <h4>{title}</h4>
      {rows.map((r) => (
        <div key={r.symbol + r.total} className="pnl-row">
          <span>{r.symbol}</span>
          <span className="muted">bought {usd(r.boughtUsd, { compact: true })}</span>
          <b className={tone(r.total)}>{signedUsd(r.total)}</b>
        </div>
      ))}
    </div>
  );
}

function CardHead({ title, note }: { title: string; note?: ReactNode }) {
  return (
    <header className="card-head">
      <h2>{title}</h2>
      {note && <p>{note}</p>}
    </header>
  );
}

function Loading({ label, inline }: { label: string; inline?: boolean }) {
  return (
    <div className={inline ? 'loading inline' : 'loading'}>
      <span className="ruler"><i /><i /><i /><i /><i /></span>
      <span>{label}…</span>
    </div>
  );
}

function Problem({ message }: { message: string }) {
  return <div className="problem card"><p>{message}</p></div>;
}
