import { useMemo, useState } from 'react';
import { BRAND } from '../lib/brand';
import type { ApiHolding, ApiRegret } from '../lib/api';
import { ladder, LADDERS, summarize, type RegretSummary, type RegretToken } from '../lib/regret';
import { price, signedUsd, usd } from '../lib/format';
import CoinChart from './CoinChart';

interface Props {
  regret: { data: ApiRegret | null; error: string | null; loading: boolean };
  summary: RegretSummary | null;
  holdings: ApiHolding[];
}

/**
 * When the trade feed is only a sample (a very busy wallet), a sell whose buy
 * fell outside the sample is capped at what the sample bought plus what is
 * held today, so it isn't counted as a big exit.
 */
export function useRegretSummary(data: ApiRegret | null, holdings: ApiHolding[] = []): RegretSummary | null {
  return useMemo(() => {
    if (!data) return null;
    const heldNow = new Map(holdings.map((h) => [h.mint, h.amount]));
    return summarize(data.tokens, { capped: data.partial, heldNow });
  }, [data, holdings]);
}

const LADDER_ROWS = 6;
const SALE_ROWS = 12;

export default function PaperHands({ regret, summary, holdings }: Props) {
  const [ladderId, setLadderId] = useState(LADDERS[1].id);
  const [openMint, setOpenMint] = useState<string | null>(null);
  const tokens = regret.data?.tokens ?? [];
  const byMint = useMemo(() => new Map(tokens.map((t) => [t.mint, t])), [tokens]);
  const heldNow = useMemo(() => new Map(holdings.map((h) => [h.mint, h.amount])), [holdings]);

  const rungs = LADDERS.find((l) => l.id === ladderId)!.rungs;
  const ladders = useMemo(
    () => tokens
      .map((t) => ladder(t, rungs, heldNow.get(t.mint) ?? 0))
      .filter((x): x is NonNullable<typeof x> => x !== null && Math.abs(x.edgeUsd) >= 0.5)
      .sort((a, b) => Math.abs(b.edgeUsd) - Math.abs(a.edgeUsd))
      .slice(0, LADDER_ROWS),
    [tokens, rungs, heldNow],
  );
  const ladderTotal = ladders.reduce((s, l) => s + l.edgeUsd, 0);
  // How many coins the plan could be replayed on at all, before the ranking and the row limit.
  const replayable = useMemo(() => tokens.filter((t) => ladder(t, rungs, heldNow.get(t.mint) ?? 0) !== null).length, [tokens, rungs, heldNow]);
  const noRung = ladders.length > 0 && ladders.every((l) => l.hits.every((h) => h.at === null));

  if (regret.loading) {
    return (
      <section className="card paper">
        <div className="loading inline"><span className="ruler"><i /><i /><i /><i /><i /></span><span>Loading six months of trades…</span></div>
      </section>
    );
  }
  if (regret.error) {
    return (
      <section className="card paper">
        <p className="muted">Couldn’t load this wallet’s trades right now. {regret.error}</p>
      </section>
    );
  }
  if (!summary || !regret.data) return null;

  if (summary.verdicts.length === 0 && ladders.length === 0) {
    return (
      <section className="card paper">
        <p className="muted">No trades in the last {Math.round(regret.data.windowDays / 30)} months, so there’s nothing to review yet.</p>
      </section>
    );
  }

  const net = summary.costUsd - summary.savedUsd;
  const months = Math.round(regret.data.windowDays / 30);
  const covered = regret.data.coveredDays;
  const thin = regret.data.partial && covered !== undefined && covered < regret.data.windowDays * 0.5;
  const coverage = covered === undefined
    ? null
    : covered >= 2 ? `${Math.round(covered)} days` : `${Math.max(1, Math.round(covered * 24))} hours`;
  return (
    <section className="card paper">
      <div className="paper-hero">
        <div>
          <p className="eyebrow">
            Last {months} months · {regret.data.tradeCount.toLocaleString('en-US')} trades{regret.data.partial ? ' sampled' : ''}
          </p>
          <h2 className="display paper-line">
            {net >= 0
              ? <>Selling early cost you <span className="down">{usd(net, { compact: true })}</span>.</>
              : <>Your exits saved you <span className="up">{usd(-net, { compact: true })}</span>.</>}
          </h2>
          <p className="verdict-sub">
            {exitCounts(summary)}
            {summary.topMissedUsd > 0 && <> Selling each at its later peak would have added <b>{usd(summary.topMissedUsd, { compact: true })}</b>.</>}
          </p>
        </div>
        <div className="paper-score" title="Share of your sales, by value, that would be worth more today">
          <ScoreRing summary={summary} />
        </div>
      </div>

      {thin && (
        <p className="sample-note">
          This wallet trades thousands of times a month, more than Coingecko returns at once. These figures use its
          latest {regret.data.tradeCount.toLocaleString('en-US')} trades, covering about {coverage} of the last {months} months, so treat them as a sample.
          Same-day round trips are netted out.
        </p>
      )}

      {summary.verdicts.length > 0 && (
        <div className="sales">
          <p className="sales-hint">Tap a coin to see its price chart with your trades.</p>
          <div className="sale head">
            <span>Coin</span><span>Price since</span><span>Sold for</span><span>Worth today</span><span>At peak</span><span />
          </div>
          {summary.verdicts.slice(0, SALE_ROWS).map((v) => {
            const tok = byMint.get(v.mint)!;
            const early = (v.holdDeltaUsd ?? 0) > 0;
            const unpriced = v.holdDeltaUsd === null;
            const open = openMint === v.mint;
            const avgSell = v.soldAmount > 0 ? v.proceedsUsd / v.soldAmount : null;
            return (
              <div key={v.mint} className={`sale-wrap ${open ? 'open' : ''}`}>
                <button className="sale" aria-expanded={open} onClick={() => setOpenMint(open ? null : v.mint)} title={open ? 'Hide chart' : 'Show chart'}>
                  <span className="sym" title={v.name}><Caret open={open} />{v.symbol}</span>
                  <Spark tok={tok} />
                  <span className="num">{usd(v.proceedsUsd, { compact: true })}</span>
                  <span className={`num ${unpriced ? 'muted' : early ? 'down' : 'up'}`}>{usd(v.ifHeldUsd, { compact: true })}</span>
                  <span className="num muted">{usd(v.atTopUsd, { compact: true })}</span>
                  {unpriced
                    ? <span className="tag">No price</span>
                    : <span className={`tag ${early ? 'tag-early' : 'tag-good'}`}>{early ? 'Sold early' : 'Good exit'}</span>}
                </button>
                {open && (
                  <div className="sale-detail">
                    <p className="sale-summary">
                      {unpriced
                        ? <>You sold {v.symbol} at an average of <b>{price(avgSell)}</b>. Coingecko has no recent price for it, so it isn’t in the totals.</>
                        : <>You sold {v.symbol} at an average of <b>{price(avgSell)}</b>. Its latest daily close is <b>{price(tok.priceNow)}</b>,
                          so holding it would be worth <b className={early ? 'down' : 'up'}>{usd(Math.abs(v.holdDeltaUsd ?? 0), { compact: true })}</b> {early ? 'more' : 'less'} than you got.</>}
                    </p>
                    <CoinChart tok={tok} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {ladders.length > 0 && (
        <div className="ladder">
          <div className="ladder-head">
            <div>
              <h3>What if you’d sold in stages?</h3>
              <p className="muted">Sell a quarter at each multiple of your average entry price and keep the last quarter, compared with what you actually did. {ladders.length < replayable ? `Shown for the ${ladders.length === 1 ? 'coin' : `${ladders.length} coins`} where it mattered most.` : ''}</p>
              <p className="muted">Koku could replay {replayable} of the {tokens.length} coin{tokens.length === 1 ? '' : 's'} in the trades it read. A coin is left out when its buys fall outside those trades, it has no daily price after the last buy, or under half of what was bought can be traced to a sale or to what you hold now.</p>
            </div>
            <div className="pills" role="tablist" aria-label="Exit plan">
              {LADDERS.map((l) => (
                <button key={l.id} role="tab" aria-selected={l.id === ladderId} className={l.id === ladderId ? 'on' : ''} onClick={() => setLadderId(l.id)}>
                  {l.label}
                </button>
              ))}
            </div>
          </div>
          <p className="ladder-total">
            {ladders.length === 1 ? 'On this coin' : `Across these ${ladders.length} coins`}, this plan would have left you <b className={ladderTotal >= 0 ? 'up' : 'down'}>{usd(Math.abs(ladderTotal), { compact: true })}</b> {ladderTotal >= 0 ? 'better off' : 'worse off'} than your actual trades.
            {noRung && ' No rung was reached, so the plan would simply have held to today.'}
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
      <p className="footnote">
        Worth today uses each coin’s latest daily close. At peak uses the highest daily price after each sale.
        {regret.data.partial && !thin && ' This wallet trades often, so this covers its latest trades in each half-month, not all of them.'}
      </p>
    </section>
  );
}

function exitCounts(s: RegretSummary): string {
  const coins = (n: number) => `${n} ${n === 1 ? 'coin' : 'coins'}`;
  const tail = s.noPriceCount ? ` ${coins(s.noPriceCount)} had no price today.` : '';
  if (s.earlyCount === 0 && s.goodCount > 0) return `All ${coins(s.goodCount)} you sold are worth less today.${tail}`;
  if (s.goodCount === 0 && s.earlyCount > 0) return `All ${coins(s.earlyCount)} you sold are worth more today.${tail}`;
  return `${coins(s.earlyCount)} sold too early, ${s.goodCount} timed well.${tail}`;
}

/** Share of sold value that would be worth more today: 0 = perfect exits. */
export function paperScore(s: RegretSummary): number {
  const early = s.verdicts.filter((v) => (v.holdDeltaUsd ?? 0) > 0).reduce((a, v) => a + v.proceedsUsd, 0);
  return s.proceedsUsd > 0 ? Math.round((early / s.proceedsUsd) * 100) : 0;
}

function Caret({ open }: { open: boolean }) {
  return (
    <svg className={`caret ${open ? 'open' : ''}`} width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
  );
}

function ScoreRing({ summary }: { summary: RegretSummary }) {
  const score = paperScore(summary);
  const r = 46;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 120 120" width="132" height="132" aria-label={`Sold early score ${score} out of 100`}>
      <circle cx="60" cy="60" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="10" />
      <circle
        cx="60" cy="60" r={r} fill="none" stroke={score > 50 ? BRAND.down : BRAND.gold400} strokeWidth="10" strokeLinecap="round"
        strokeDasharray={`${(score / 100) * c} ${c}`} transform="rotate(-90 60 60)" className="ring-arc"
      />
      <text x="60" y="58" textAnchor="middle" className="ring-num">{score}</text>
      <text x="60" y="78" textAnchor="middle" className="ring-label">SOLD EARLY</text>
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
        <circle key={s.tx} cx={x(Math.min(s.t, t1))} cy={y(Math.min(Math.max(s.priceUsd, lo), hi))} r="2.6" fill={BRAND.down} />
      ))}
    </svg>
  );
}
