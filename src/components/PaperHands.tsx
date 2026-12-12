import { useMemo, useState } from 'react';
import type { ApiHolding, ApiRegret } from '../lib/api';
import { ladder, LADDERS, summarize, type RegretSummary, type RegretToken } from '../lib/regret';
import { signedUsd, usd } from '../lib/format';

interface Props {
  regret: { data: ApiRegret | null; error: string | null; loading: boolean };
  summary: RegretSummary | null;
  holdings: ApiHolding[];
}

export function useRegretSummary(data: ApiRegret | null): RegretSummary | null {
  return useMemo(() => (data ? summarize(data.tokens) : null), [data]);
}

export default function PaperHands({ regret, summary, holdings }: Props) {
  const [ladderId, setLadderId] = useState(LADDERS[1].id);
  const tokens = regret.data?.tokens ?? [];
  const byMint = useMemo(() => new Map(tokens.map((t) => [t.mint, t])), [tokens]);
  const heldNow = useMemo(() => new Map(holdings.map((h) => [h.mint, h.amount])), [holdings]);

  const rungs = LADDERS.find((l) => l.id === ladderId)!.rungs;
  const ladders = useMemo(
    () => tokens
      .map((t) => ladder(t, rungs, heldNow.get(t.mint) ?? 0))
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => Math.abs(b.edgeUsd) - Math.abs(a.edgeUsd))
      .slice(0, 6),
    [tokens, rungs, heldNow],
  );
  const ladderTotal = ladders.reduce((s, l) => s + l.edgeUsd, 0);

  if (regret.loading) {
    return (
      <section className="card paper">
        <Head />
        <div className="loading inline"><span className="ruler"><i /><i /><i /><i /><i /></span><span>Reading six months of swaps…</span></div>
      </section>
    );
  }
  if (regret.error) {
    return (
      <section className="card paper">
        <Head />
        <p className="muted">Couldn’t read this wallet’s trades right now. {regret.error}</p>
      </section>
    );
  }
  if (!summary || !regret.data) return null;

  if (summary.verdicts.length === 0 && ladders.length === 0) {
    return (
      <section className="card paper">
        <Head />
        <p className="muted">No swaps on Solana in the last {Math.round(regret.data.windowDays / 30)} months. Diamond hands, or a fresh wallet.</p>
      </section>
    );
  }

  const net = summary.costUsd - summary.savedUsd;
  return (
    <section className="card paper">
      <Head />
      <div className="paper-hero">
        <div>
          <p className="eyebrow">Last {Math.round(regret.data.windowDays / 30)} months · {regret.data.tradeCount} swaps</p>
          <h2 className="display paper-line">
            {net >= 0
              ? <>Selling early cost you <span className="down">{usd(net, { compact: true })}</span>.</>
              : <>Your exits saved you <span className="up">{usd(-net, { compact: true })}</span>.</>}
          </h2>
          <p className="verdict-sub">
            {summary.earlyCount} sold too early, {summary.goodCount} timed well.
            {summary.topMissedUsd > 0 && <> Selling each at its later top would have added <b>{usd(summary.topMissedUsd, { compact: true })}</b>.</>}
          </p>
        </div>
        <div className="paper-score" title="Share of what you sold that is worth less today than you sold it for, by value">
          <ScoreRing summary={summary} />
        </div>
      </div>

      {summary.verdicts.length > 0 && (
        <div className="sales">
          <div className="sale head">
            <span>Coin</span><span>Price since</span><span>Sold for</span><span>Worth today</span><span>At the top</span><span />
          </div>
          {summary.verdicts.slice(0, 8).map((v) => {
            const tok = byMint.get(v.mint)!;
            const early = (v.holdDeltaUsd ?? 0) > 0;
            return (
              <div key={v.mint} className="sale">
                <span className="sym" title={v.name}>{v.symbol}</span>
                <Spark tok={tok} />
                <span className="num">{usd(v.proceedsUsd, { compact: true })}</span>
                <span className={`num ${early ? 'down' : 'up'}`}>{usd(v.ifHeldUsd, { compact: true })}</span>
                <span className="num muted">{usd(v.atTopUsd, { compact: true })}</span>
                <span className={`tag ${early ? 'tag-early' : 'tag-good'}`}>{early ? 'Paper hands' : 'Good exit'}</span>
              </div>
            );
          })}
        </div>
      )}

      {ladders.length > 0 && (
        <div className="ladder">
          <div className="ladder-head">
            <div>
              <h3>What if you’d laddered out?</h3>
              <p className="muted">Sell a quarter at each multiple of your entry price, hold the last quarter.</p>
            </div>
            <div className="pills" role="tablist" aria-label="Exit ladder">
              {LADDERS.map((l) => (
                <button key={l.id} role="tab" aria-selected={l.id === ladderId} className={l.id === ladderId ? 'on' : ''} onClick={() => setLadderId(l.id)}>
                  {l.label}
                </button>
              ))}
            </div>
          </div>
          <p className="ladder-total">
            This ladder would have left you <b className={ladderTotal >= 0 ? 'up' : 'down'}>{usd(Math.abs(ladderTotal), { compact: true })}</b> {ladderTotal >= 0 ? 'better off' : 'worse off'} than what you actually did.
          </p>
          <div className="rungs">
            {ladders.map((l) => (
              <div key={l.mint} className="rung-row">
                <span className="sym">{l.symbol}</span>
                <span className="muted small">peaked {l.peakMult >= 100 ? Math.round(l.peakMult) : l.peakMult.toFixed(1)}x</span>
                <span className="chips">
                  {l.hits.map((h) => <i key={h.mult} className={h.at !== null ? 'hit' : ''}>{h.mult}x</i>)}
                </span>
                <b className={`num ${l.edgeUsd >= 0 ? 'up' : 'down'}`}>{signedUsd(l.edgeUsd)}</b>
              </div>
            ))}
          </div>
        </div>
      )}
      {regret.data.partial && <p className="footnote">Busy wallet: this covers the most recent swaps in each month, not every one.</p>}
    </section>
  );
}

function Head() {
  return (
    <header className="card-head">
      <h2>Paper hands report</h2>
      <p>Every coin you sold, priced today and at its later top</p>
    </header>
  );
}

/** Share of sold value that would be worth more today: 0 = perfect exits. */
export function paperScore(s: RegretSummary): number {
  const early = s.verdicts.filter((v) => (v.holdDeltaUsd ?? 0) > 0).reduce((a, v) => a + v.proceedsUsd, 0);
  return s.proceedsUsd > 0 ? Math.round((early / s.proceedsUsd) * 100) : 0;
}

function ScoreRing({ summary }: { summary: RegretSummary }) {
  const score = paperScore(summary);
  const r = 46;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 120 120" width="132" height="132" aria-label={`Paper hands score ${score} out of 100`}>
      <circle cx="60" cy="60" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="10" />
      <circle
        cx="60" cy="60" r={r} fill="none" stroke={score > 50 ? '#ff7a7a' : '#b9f46a'} strokeWidth="10" strokeLinecap="round"
        strokeDasharray={`${(score / 100) * c} ${c}`} transform="rotate(-90 60 60)" className="ring-arc"
      />
      <text x="60" y="58" textAnchor="middle" className="ring-num">{score}</text>
      <text x="60" y="78" textAnchor="middle" className="ring-label">PAPER HANDS</text>
    </svg>
  );
}

function Spark({ tok }: { tok: RegretToken }) {
  const W = 120;
  const H = 30;
  const pts = tok.series;
  if (pts.length < 2) return <span className="spark muted small">no chart</span>;
  const t0 = pts[0][0];
  const t1 = pts[pts.length - 1][0];
  const closes = pts.map((p) => p[2]);
  const lo = Math.min(...closes);
  const hi = Math.max(...closes);
  const x = (t: number) => ((t - t0) / Math.max(1, t1 - t0)) * W;
  const y = (v: number) => H - 2 - ((v - lo) / Math.max(1e-18, hi - lo)) * (H - 4);
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p[0]).toFixed(1)} ${y(p[2]).toFixed(1)}`).join(' ');
  return (
    <svg className="spark" viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden="true">
      <path d={d} fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1.4" />
      {tok.sells.filter((s) => s.t >= t0).map((s) => (
        <circle key={s.tx} cx={x(Math.min(s.t, t1))} cy={y(Math.min(Math.max(s.priceUsd, lo), hi))} r="2.6" fill="#ff7a7a" />
      ))}
    </svg>
  );
}
