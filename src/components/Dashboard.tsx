import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { SERIES_COLORS } from '../lib/brand';
import type { useKoku, Analysis, BenchmarkResult } from '../lib/useKoku';
import { list, parseStake, SECTORS, setReference, setStake, usePrefs, WINDOWS, YOU_COLOR, type WindowDays } from '../lib/benchmarks';
import { verdictLine } from '../lib/wording';
import { amount, pct, price, shortAddress, signedUsd, tone, usd } from '../lib/format';
import { useCountUp } from '../lib/useCountUp';
import RaceChart from './RaceChart';
import Compare from './Compare';
import ChartFrame from './ChartFrame';
import { useCompare, useCompareList } from '../lib/compare';
import PaperHands, { paperScore, useRegretSummary } from './PaperHands';
import Rivals from './Rivals';
import ShareSheet from './ShareSheet';
import { useCoinTypes, useRegret, useRivals } from '../lib/useExtras';
import { COIN_TYPES, TYPE_COLORS, typeSlices, type CoinType } from '../lib/coinTypes';
import type { RegretSummary } from '../lib/regret';
import type { ApiRegret } from '../lib/api';
import { buildPositions, positionStats, tradeMint, WSOL as WSOL_MINT, type Position, type PositionStats } from '../lib/positions';
import { isStable } from '../lib/analytics';
import { actualReturn, type ActualReason } from '../lib/actual';
import { restartWalk, useWalk, walkComplete } from '../lib/walkthrough';

type State = ReturnType<typeof useKoku>;
const NONE: never[] = [];

export const TABS = [
  { id: 'overview', label: 'Overview', title: 'Overview', blurb: 'Where your portfolio stands today, and where to look next.' },
  { id: 'holdings', label: 'Holdings', title: 'Holdings and PnL', blurb: 'What you hold today, and what your trades have made or lost.' },
  { id: 'benchmarks', label: 'Benchmarks', title: 'What if you’d held something else?', blurb: 'What the same money would have done elsewhere over the same period, and the risk each choice took.' },
  { id: 'exits', label: 'Exits', title: 'Exit review', blurb: 'Every coin you sold in the last 6 months, valued today and at its later peak, plus how an exit plan would have done.' },
  { id: 'leaderboard', label: 'Leaderboard', title: 'You vs the top traders', blurb: 'How you rank against the 50 most profitable wallets on the coins you’ve bought the most of.' },
] as const;
export type TabId = (typeof TABS)[number]['id'];

interface Props {
  address: string;
  days: WindowDays;
  onDays: (d: WindowDays) => void;
  tab: TabId;
  onTab: (t: TabId) => void;
  state: State;
}

export default function Dashboard({ address, days, onDays, tab, onTab, state }: Props) {
  const { status, error, portfolio, holdings, analysis, historyLoading, concentration } = state;
  const prefs = usePrefs();
  // Held coins (not SOL or stablecoins), so Holdings can show their trades too.
  const heldMints = useMemo(
    () => (portfolio?.holdings ?? [])
      .filter((h) => (h.valueUsd ?? 0) >= 1 && !isStable(h.symbol) && tradeMint(h.mint) !== WSOL_MINT)
      .sort((a, b) => (b.valueUsd ?? 0) - (a.valueUsd ?? 0))
      .slice(0, 10)
      .map((h) => h.mint),
    [portfolio],
  );
  const regret = useRegret(status === 'ready' ? address : null, heldMints);
  const summary = useRegretSummary(regret.data, portfolio?.holdings);
  const rivals = useRivals(address, portfolio);
  const coinTypes = useCoinTypes(status === 'ready' ? portfolio?.holdings ?? null : null);
  const compareList = useCompareList();
  const compareEntries = useMemo(() => compareList.entries.filter((e) => e.address !== address), [compareList.entries, address]);
  const chartDates = useMemo(() => analysis?.chart.map((r) => r.date) ?? null, [analysis]);
  // Compared wallets load only once someone opens the Benchmarks tab.
  const [benchSeen, setBenchSeen] = useState(tab === 'benchmarks');
  useEffect(() => { if (tab === 'benchmarks') setBenchSeen(true); }, [tab]);
  const compare = useCompare(benchSeen ? compareEntries : NONE, days, chartDates);
  const raceExtra = useMemo(() => compare.lines.filter((l) => l.stats), [compare.lines]);

  // The Next cards guide a first walk through the tabs, then step aside.
  const walk = useWalk();
  const { see, finish: endWalk } = walk;
  useEffect(() => { see(tab); }, [tab, see]);
  const walkDone = walkComplete(walk.walk, TABS.map((t) => t.id));

  const go = useCallback((t: TabId) => {
    if (walkDone && t !== tab) endWalk();
    onTab(t);
    const bar = document.querySelector('.tabbar');
    if (bar && bar.getBoundingClientRect().top < 0) window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [onTab, walkDone, tab, endWalk]);

  // Number keys 1-5 jump between tabs, unless the person is typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || el?.closest('input, textarea, select, [contenteditable]')) return;
      const i = Number(e.key) - 1;
      if (i >= 0 && i < TABS.length) go(TABS[i].id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  if (status === 'loading') return <Loading label="Reading the wallet on Solana" />;
  if (status === 'error') return <Problem message={error ?? 'Something went wrong.'} />;
  if (!portfolio) return null;

  const win = WINDOWS.find((w) => w.days === days)!;
  const meta = TABS.find((t) => t.id === tab)!;
  const picker = <WindowPicker days={days} onDays={onDays} />;

  return (
    <div className="dash">
      <TabBar tab={tab} onTab={go} />

      <div className="tab-panel" key={tab} role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab !== 'overview' && (
          <header className="tab-intro">
            <h1>{meta.title}</h1>
            <p>{meta.blurb}</p>
          </header>
        )}

        {tab === 'overview' && (
          <Overview
            address={address}
            state={state}
            windowLong={win.long}
            days={days}
            picker={picker}
            summary={summary}
            regretLoading={regret.loading}
            rivals={rivals}
            typeOf={coinTypes.typeOf}
            onTab={go}
            onGuide={walk.active ? undefined : restartWalk}
          />
        )}

        {tab === 'benchmarks' && (analysis ? (
          <div className="stack">
            <div className="window-bar">
              <p>Choose a period and what to compare against. Both apply to everything below.</p>
              {picker}
            </div>
            <ReferenceBar startValue={startValue(holdings, analysis)} />
            <section className={`card ${historyLoading ? 'is-refreshing' : ''}`}>
              <CardHead
                title="The same start, in hindsight"
                note={prefs.stake === null
                  ? `How each has changed since the start of ${win.long}, based on what you hold today.`
                  : `${usd(prefs.stake)} in each at the start of ${win.long}, based on what you hold today.`}
              />
              <RaceChart rows={analysis.chart} extra={raceExtra} references={prefs.benchmarks} stake={prefs.stake} title={`Your portfolio vs ${list(prefs.benchmarks.map((b) => b.inSentence))} over ${win.long}`} />
              <ActualReturn analysis={analysis} days={days} holdings={portfolio.holdings} regret={regret.data} regretFailed={!!regret.error} windowLong={win.long} />
              <MissingNote analysis={analysis} />
              {analysis.coveragePct < 99.5 && (
                <p className="footnote">
                  {pct(analysis.coveragePct, 0, false)} of your portfolio has price history for the whole period.
                  {analysis.excluded.length > 0 && <> Not included: {analysis.excluded.slice(0, 6).join(', ')}{analysis.excluded.length > 6 ? ` and ${analysis.excluded.length - 6} more` : ''}.</>}
                </p>
              )}
            </section>
            <Compare
              analysis={analysis}
              windowLong={win.long}
              own={address}
              entries={compareEntries}
              lines={compare.lines}
              state={compare.state}
              stake={prefs.stake}
              onAdd={compareList.add}
              onRemove={compareList.remove}
            />
            <div className="grid-2">
              <RiskPanel analysis={analysis} concentration={concentration} />
              <Movers analysis={analysis} windowLong={win.long} />
            </div>
          </div>
        ) : holdings.length === 0
          ? <Empty>This wallet holds no priced tokens right now, so there’s nothing to compare.</Empty>
          : state.historyError ? <HistoryProblem state={state} /> : <Loading label="Loading price history" inline />)}

        {tab === 'exits' && <PaperHands regret={regret} summary={summary} holdings={portfolio.holdings} />}

        {tab === 'leaderboard' && <Rivals {...rivals} />}

        {tab === 'holdings' && (
          <HoldingsTab state={state} regret={regret.data} regretLoading={regret.loading} windowLong={win.long} types={coinTypes} />
        )}

        {walk.active && <NextStep tab={tab} onTab={go} onClose={endWalk} />}
      </div>
    </div>
  );
}

/* ---------- Navigation ---------- */

function TabBar({ tab, onTab }: { tab: TabId; onTab: (t: TabId) => void }) {
  const listRef = useRef<HTMLDivElement>(null);
  const [ink, setInk] = useState<{ left: number; width: number } | null>(null);

  const measure = useCallback(() => {
    const el = listRef.current?.querySelector<HTMLButtonElement>(`[data-tab="${tab}"]`);
    if (el) setInk({ left: el.offsetLeft, width: el.offsetWidth });
  }, [tab]);
  useLayoutEffect(() => {
    measure();
    listRef.current?.querySelector<HTMLButtonElement>(`[data-tab="${tab}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [measure, tab]);
  useEffect(() => {
    window.addEventListener('resize', measure);
    document.fonts?.ready.then(measure).catch(() => undefined);
    return () => window.removeEventListener('resize', measure);
  }, [measure]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const i = TABS.findIndex((t) => t.id === tab);
    const next = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length].id;
    onTab(next);
    listRef.current?.querySelector<HTMLButtonElement>(`[data-tab="${next}"]`)?.focus();
  };

  return (
    <nav className="tabbar" aria-label="Sections">
      <div className="tabs" role="tablist" ref={listRef} onKeyDown={onKeyDown}>
        {ink && <span className="tab-ink" style={{ transform: `translateX(${ink.left}px)`, width: ink.width }} aria-hidden="true" />}
        {TABS.map((t, i) => (
          <button
            key={t.id}
            id={`tab-${t.id}`}
            data-tab={t.id}
            role="tab"
            aria-selected={t.id === tab}
            aria-controls={`panel-${t.id}`}
            tabIndex={t.id === tab ? 0 : -1}
            className={`tab ${t.id === tab ? 'on' : ''}`}
            onClick={() => onTab(t.id)}
            title={`${t.title} (press ${i + 1})`}
          >
            <TabIcon id={t.id} />
            <span>{t.label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}

function TabIcon({ id }: { id: TabId }) {
  const p = {
    overview: 'M4 5h7v7H4zM13 5h7v4h-7zM13 11h7v8h-7zM4 14h7v5H4z',
    benchmarks: 'M3 18l5-6 4 3 8-9M16 6h4v4',
    exits: 'M4 18h4l3-5 3 3 6-9M4 6v12',
    leaderboard: 'M6 20v-6M12 20V8M18 20v-9M4 20h16',
    holdings: 'M4 7h16v12H4zM4 7l2-3h12l2 3M9 12h6',
  }[id];
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={p} />
    </svg>
  );
}

function NextStep({ tab, onTab, onClose }: { tab: TabId; onTab: (t: TabId) => void; onClose: () => void }) {
  const i = TABS.findIndex((t) => t.id === tab);
  const next = TABS[i + 1];
  const close = (
    <button className="next-close" onClick={onClose} aria-label="Hide the guide cards" title="Hide the guide cards">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
    </button>
  );
  if (!next) {
    return (
      <div className="next-wrap">
        <button className="next-step" onClick={() => onTab('overview')}>
          <span className="next-label">You’ve seen it all</span>
          <span className="next-title">Back to the overview <Arrow back /></span>
          <span className="next-blurb">These guide cards go away now. Tap Show the guide on the overview to bring them back.</span>
        </button>
        {close}
      </div>
    );
  }
  return (
    <div className="next-wrap">
      <button className="next-step" onClick={() => onTab(next.id)}>
        <span className="next-label">Next · {i + 2} of {TABS.length}</span>
        <span className="next-title">{next.title} <Arrow /></span>
        <span className="next-blurb">{next.blurb}</span>
      </button>
      {close}
    </div>
  );
}

function Arrow({ back }: { back?: boolean }) {
  return (
    <svg className="arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={back ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}

/** What the portfolio held today was worth on the first day of the window. */
function startValue(holdings: { valueUsd: number | null }[], analysis: Analysis | null): number | null {
  const now = holdings.reduce((s, h) => s + (h.valueUsd ?? 0), 0);
  const ret = analysis?.you?.totalReturnPct;
  return ret === undefined || ret <= -100 || now <= 0 ? null : now / (1 + ret / 100);
}

/** Swap each sector's reference, and optionally set a starting amount to see dollars instead of percentages. */
function ReferenceBar({ startValue: then }: { startValue: number | null }) {
  const { choice, stake } = usePrefs();
  const [draft, setDraft] = useState('');
  useEffect(() => { setDraft(stake === null ? '' : String(Math.round(stake * 100) / 100)); }, [stake]);
  return (
    <div className="ref-bar">
      {SECTORS.map((s) => (
        <label key={s.slot} className="ref-field" style={{ ['--accent' as string]: s.color }}>
          <span className="ref-label"><i />{s.label}</span>
          <select value={choice[s.slot]} onChange={(e) => setReference(s.slot, e.target.value)}>
            {s.options.map((o) => <option key={o.ref} value={o.ref}>{o.label}</option>)}
          </select>
        </label>
      ))}
      <label className="ref-field ref-stake">
        <span className="ref-label">Starting amount <small>optional</small></span>
        <span className="stake-input">
          <b>$</b>
          <input
            inputMode="decimal"
            placeholder="e.g. 1,000"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={(e) => setStake(parseStake(e.target.value))}
            onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
            aria-label="Starting amount in dollars"
          />
        </span>
      </label>
      <div className="ref-actions">
        {then !== null && then >= 1 && Math.round(then) !== stake && (
          <button className="link-btn tight" onClick={() => setStake(Math.round(then))}>Use this portfolio’s value then ({usd(Math.round(then))})</button>
        )}
        {stake !== null && <button className="link-btn tight" onClick={() => setStake(null)}>Back to percentages</button>}
      </div>
    </div>
  );
}

function WindowPicker({ days, onDays }: { days: WindowDays; onDays: (d: WindowDays) => void }) {
  return (
    <div className="pills" role="radiogroup" aria-label="Time period">
      {WINDOWS.map((w) => (
        <button key={w.days} role="radio" aria-checked={w.days === days} className={w.days === days ? 'on' : ''} onClick={() => onDays(w.days)}>
          {w.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- Overview ---------- */

interface OverviewProps {
  address: string;
  state: State;
  windowLong: string;
  days: WindowDays;
  picker: ReactNode;
  summary: RegretSummary | null;
  regretLoading: boolean;
  rivals: ReturnType<typeof useRivals>;
  typeOf: (key: string) => CoinType | null;
  onTab: (t: TabId) => void;
  /** Brings the guide cards back; only when they are hidden. */
  onGuide?: () => void;
}

function Overview({ address, state, windowLong, days, picker, summary, regretLoading, rivals, typeOf, onTab, onGuide }: OverviewProps) {
  const { portfolio, holdings, analysis, concentration } = state;
  const total = portfolio?.totalValueUsd ?? holdings.reduce((a, h) => a + (h.valueUsd ?? 0), 0);
  const value = useCountUp(total);

  const won = analysis?.benchmarks.filter((b) => b.edgePts !== null && b.edgePts > 0).length ?? 0;
  const counted = analysis?.benchmarks.filter((b) => b.edgePts !== null).length ?? 0;
  const net = summary && summary.verdicts.length ? summary.costUsd - summary.savedUsd : null;
  const bestRank = [...rivals.ranks].filter((r) => r.inTop && (r.myRealizedUsd ?? 0) > 0)
    .sort((a, b) => (a.profitRank ?? 99) - (b.profitRank ?? 99))[0];

  const changes = portfolio?.holdings ?? [];
  let dayDelta = 0;
  let dayBase = 0;
  for (const h of holdings) {
    const c = changes.find((x) => x.key === h.key)?.change24hPct;
    if (c === null || c === undefined || !Number.isFinite(c) || !h.valueUsd) continue;
    const before = h.valueUsd / (1 + c / 100);
    dayDelta += h.valueUsd - before;
    dayBase += before;
  }
  const dayPct = dayBase > 0 ? (dayDelta / dayBase) * 100 : null;

  return (
    <div className="stack">
      <div className="overview-top">
        <section className="hero-card">
          <p className="eyebrow">Portfolio value · {shortAddress(address)}</p>
          <div className="networth networth-xl">{value === null ? '–' : usd(value)}</div>
          {dayPct !== null && (
            <p className="day-change"><span className={tone(dayDelta)}>{dayDelta >= 0 ? '+' : '−'}{usd(Math.abs(dayDelta))} ({pct(dayPct)})</span> in the last 24 hours</p>
          )}
          {holdings.length === 0
            ? <p className="verdict-sub">This wallet has no priced tokens worth over $1 right now. You can still review its trades in Exits and Leaderboard.</p>
            : (
              <>
                <div className="verdict-bar"><span className="eyebrow">Performance</span>{picker}</div>
                {analysis ? <Verdict analysis={analysis} windowLong={windowLong} /> : state.historyError ? <HistoryProblem state={state} /> : <Loading label="Loading price history" inline />}
              </>
            )}
          {analysis && <ShareButton analysis={analysis} days={days} windowLong={windowLong} summary={summary} />}
        </section>
        {holdings.length > 0 && <TopHoldings state={state} typeOf={typeOf} onAll={() => onTab('holdings')} />}
      </div>

      {analysis && (
        <section className="scoreboard">
          {analysis.benchmarks.map((b, i) => <ScoreCard key={b.id} b={b} you={analysis.you?.totalReturnPct ?? null} delay={i} />)}
        </section>
      )}

      <section className="explore">
        <div className="explore-head">
          <h2>Explore your portfolio</h2>
          <p>
            Four more views, one tap away.<span className="kbd-hint"> Press 1 to 5 to switch tabs.</span>
            {onGuide && <> <button type="button" className="link-btn" onClick={onGuide}>Show the guide</button></>}
          </p>
        </div>
        <div className="explore-grid">
          <Guide
            n={2}
            title="Holdings"
            onClick={() => onTab('holdings')}
            stat={`${holdings.length} token${holdings.length === 1 ? '' : 's'}`}
            tone="flat"
            text={concentration.topSymbol ? `${concentration.topSymbol} is ${pct(concentration.topSharePct, 0, false)} of your portfolio. Entry prices, coin types and PnL inside.` : 'Every token you hold, and how your trades have done.'}
          />
          <Guide
            n={3}
            title="Benchmarks"
            onClick={() => onTab('benchmarks')}
            stat={analysis ? (counted ? `Ahead of ${won} of ${counted}` : 'No benchmark data') : holdings.length ? 'Loading…' : 'Nothing held'}
            tone={analysis && counted ? (won * 2 > counted ? 'up' : won === 0 ? 'down' : 'flat') : 'flat'}
            text="The same start in each, a risk comparison, and which holdings drove your return."
          />
          <Guide
            n={4}
            title="Exits"
            onClick={() => onTab('exits')}
            stat={net !== null ? (net > 0 ? `${usd(net, { compact: true })} left on the table` : `${usd(-net, { compact: true })} saved by selling`) : regretLoading ? 'Loading trades…' : 'No recent sales'}
            tone={net === null ? 'flat' : net > 0 ? 'down' : 'up'}
            text={summary && summary.verdicts.length ? `${soldLine(paperScore(summary))} See what an exit plan would have done.` : 'What each coin you sold is worth now, and how an exit plan would have done.'}
          />
          <Guide
            n={5}
            title="Leaderboard"
            onClick={() => onTab('leaderboard')}
            stat={bestRank ? `#${bestRank.profitRank} of ${bestRank.listSize} on ${bestRank.symbol}` : rivals.loading ? 'Loading ranks…' : rivals.ranks.length ? 'Outside the top 50' : 'No ranked coins'}
            tone={bestRank ? 'up' : 'flat'}
            text="Your profit and entry price against the top 50 traders on each coin."
          />
        </div>
      </section>
    </div>
  );
}

const soldLine = (score: number) => score <= 0
  ? 'Everything you sold is worth less today.'
  : score >= 100 ? 'Everything you sold is worth more today.' : `${score}% of what you sold is worth more today.`;

function TopHoldings({ state, typeOf, onAll }: { state: State; typeOf: (key: string) => CoinType | null; onAll: () => void }) {
  const total = state.holdings.reduce((a, h) => a + (h.valueUsd ?? 0), 0);
  const top = state.holdings.slice(0, 5);
  return (
    <section className="card top-holdings">
      <CardHead title="Top holdings" note={`${state.holdings.length} token${state.holdings.length === 1 ? '' : 's'}`} />
      <ul>
        {top.map((h, i) => {
          const share = total > 0 ? ((h.valueUsd ?? 0) / total) * 100 : 0;
          const change = state.portfolio?.holdings.find((x) => x.key === h.key)?.change24hPct ?? null;
          return (
            <li key={h.key}>
              <i className="swatch" style={{ background: SLICE_COLORS[i] }} />
              <div className="th-name"><b>{h.symbol}<TypeTag type={typeOf(h.key)} /></b><span className="th-bar"><span className="grow" style={{ width: `${share}%`, background: SLICE_COLORS[i], animationDelay: `${i * 50}ms` }} /></span></div>
              <div className="th-val"><b>{usd(h.valueUsd, { compact: true })}</b><span className={tone(change)}>{pct(change)}</span></div>
            </li>
          );
        })}
      </ul>
      <button className="link-btn tight th-all" onClick={onAll}>See all holdings and PnL <Arrow /></button>
    </section>
  );
}

function Guide({ n, title, stat, text, tone: t, onClick }: { n: number; title: string; stat: string; text: string; tone: 'up' | 'down' | 'flat'; onClick: () => void }) {
  return (
    <button className="guide" onClick={onClick} style={{ animationDelay: `${n * 60}ms` }}>
      <span className="guide-top">
        <span className="guide-title">{title}</span>
        <kbd>{n}</kbd>
      </span>
      <span className={`guide-stat ${t}`}>{stat}</span>
      <span className="guide-text">{text}</span>
      <span className="guide-go">Open <Arrow /></span>
    </button>
  );
}

function MissingNote({ analysis }: { analysis: Analysis }) {
  const missing = analysis.benchmarks.filter((b) => b.missing);
  if (!missing.length) return null;
  return (
    <p className="footnote">
      Not compared: {missing.map((b) => `${b.label} (${b.missing === 'short' ? 'not enough history' : 'prices didn’t load'})`).join(', ')}.
    </p>
  );
}

function Verdict({ analysis, windowLong }: { analysis: Analysis; windowLong: string }) {
  const you = analysis.you;
  const shown = useCountUp(you ? Math.abs(you.totalReturnPct) : null);
  if (!you) return <p className="verdict-sub">Not enough price history for this period. Try a shorter one.</p>;
  const ahead = analysis.benchmarks.filter((b) => b.edgePts !== null && b.edgePts > 0).map((b) => b.inSentence);
  const behind = analysis.benchmarks.filter((b) => b.edgePts !== null && b.edgePts <= 0).map((b) => b.inSentence);
  const line = verdictLine(you.totalReturnPct, ahead, behind) || 'Benchmark prices didn’t load, so there’s nothing to compare yet.';

  return (
    <div className="verdict">
      <h1 className="display">
        Held over {windowLong}, the portfolio you have today would have {you.totalReturnPct >= 0 ? 'gained' : 'lost'}{' '}
        <span className={tone(you.totalReturnPct)}>{pct(shown ?? 0, 1, false)}</span>
      </h1>
      <p className="verdict-sub">{line}</p>
      <p className="footnote">
        This replays what you hold now, not what you paid or when you bought, so it shows whether these were good things to hold. How you traded is in Exits, and in the actual return on Benchmarks.
        {analysis.coveragePct < 99.5 && ` ${pct(analysis.coveragePct, 0, false)} of your portfolio has price history for the whole period.`}
      </p>
      <MissingNote analysis={analysis} />
    </div>
  );
}

const ACTUAL_WHY: Record<Exclude<ActualReason, 'loading'>, string> = {
  year: 'Koku reads the last 6 months of trades, so it can’t work out the actual return over a full year. Pick a shorter period to see it.',
  partial: 'This wallet trades too often for Koku to read every swap, so it leaves the actual return out rather than guess.',
  transfers: 'Some tokens came in or went out by transfer rather than by swap, so Koku can’t work out the actual return from trades alone.',
  unpriced: 'Koku couldn’t price some of what this wallet held at the start of the period, so it leaves the actual return out rather than guess.',
  empty: 'Nothing in this wallet has a price right now.',
};

function ActualReturn({ analysis, days, holdings, regret, regretFailed, windowLong }: {
  analysis: Analysis;
  days: WindowDays;
  holdings: NonNullable<State['portfolio']>['holdings'];
  regret: ApiRegret | null;
  regretFailed: boolean;
  windowLong: string;
}) {
  const hold = analysis.you?.totalReturnPct ?? null;
  const actual = useMemo(
    () => actualReturn({ days, holdings, regret, prices: analysis.prices, startT: Date.parse(`${analysis.firstDate}T00:00:00Z`) / 1000 }),
    [days, holdings, regret, analysis],
  );
  if (hold === null) return null;
  const gap = actual.ok ? actual.returnPct - hold : null;
  let take: string;
  if (!actual.ok) take = actual.reason === 'loading' ? (regretFailed ? 'Your trades didn’t load, so there’s no actual return to show.' : 'Reading your trades…') : ACTUAL_WHY[actual.reason];
  else if (!actual.swaps) take = `No swaps in ${windowLong}, so the chart is what actually happened.`;
  else if (Math.abs(gap!) < 0.5) take = 'Your trades made little difference: you ended up about where holding would have left you.';
  else take = gap! > 0
    ? `Your trades added ${pct(gap!, 1, false).replace('%', '')} points over just holding today’s portfolio.`
    : `Your trades cost ${pct(-gap!, 1, false).replace('%', '')} points against just holding today’s portfolio.`;

  return (
    <div className="actual">
      <div className={`actual-figs ${actual.ok || actual.reason === 'loading' ? '' : 'is-single'}`}>
        <div className="actual-fig">
          <span>Today’s holdings, held all period</span>
          <b className={tone(hold)}>{pct(hold, 1)}</b>
        </div>
        {(actual.ok || actual.reason === 'loading') && (
          <div className={`actual-fig ${actual.ok ? '' : 'is-off'}`}>
            <span>What actually happened, trades included</span>
            <b className={actual.ok ? tone(actual.returnPct) : ''}>{actual.ok ? pct(actual.returnPct, 1) : '–'}</b>
          </div>
        )}
      </div>
      <p className="actual-take">{take}</p>
      {actual.ok && actual.swaps && (
        <p className="footnote">
          Koku undoes every swap since the start of the period to find what you held then, worth {usd(actual.startUsd, { compact: true })} at the time, against {usd(actual.endUsd, { compact: true })} now. Deposits and withdrawals aren’t swaps, so they aren’t counted.
        </p>
      )}
    </div>
  );
}

function ShareButton({ analysis, days, windowLong, summary }: { analysis: Analysis; days: WindowDays; windowLong: string; summary: RegretSummary | null }) {
  const { benchmarks: references } = usePrefs();
  const [open, setOpen] = useState(false);
  if (!analysis.you) return null;
  const q = new URLSearchParams();
  q.set('d', String(days));
  q.set('r', analysis.you.totalReturnPct.toFixed(1));
  for (const b of analysis.benchmarks) if (b.edgePts !== null) q.set(b.id, b.edgePts.toFixed(1));
  // A swapped-in reference travels as its short code, so the card can name it.
  const SWAP_PARAM = { gold: 'gx', btc: 'bx', spx: 'sx' } as const;
  for (const b of references) if (b.ref !== b.id) q.set(SWAP_PARAM[b.id], b.ref);
  const paperCost = summary && summary.verdicts.length > 0 ? summary.costUsd - summary.savedUsd : null;
  if (paperCost !== null) q.set('ph', Math.round(paperCost).toString());
  const ahead = analysis.benchmarks.filter((b) => b.edgePts !== null && b.edgePts > 0).map((b) => b.inSentence);
  const behind = analysis.benchmarks.filter((b) => b.edgePts !== null && b.edgePts <= 0).map((b) => b.inSentence);
  const said = verdictLine(analysis.you.totalReturnPct, ahead, behind, 'It');
  const vs = said ? ` ${said}` : '';
  const lines = [
    `Held over ${windowLong}, the Solana portfolio I have today would have ${analysis.you.totalReturnPct >= 0 ? 'gained' : 'lost'} ${pct(Math.abs(analysis.you.totalReturnPct), 1, false)}.${vs}`,
  ];
  if (paperCost !== null && paperCost > 0) lines.push(`Cost of selling early (last 6 months): ${usd(paperCost, { compact: true })}.`);
  lines.push('See how yours compares on Koku.');
  return (
    <div className="share-row">
      <button className="btn btn-light" onClick={() => setOpen(true)}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 13v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" /></svg>
        Share your scorecard
      </button>
      {open && <ShareSheet query={q} extraLabel={paperCost === null || Math.abs(paperCost) < 1 ? null : paperCost > 0 ? 'Show cost of selling early' : 'Show what selling saved you'} postText={lines.join(' ')} onClose={() => setOpen(false)} />}
    </div>
  );
}

function ScoreCard({ b, you, delay }: { b: BenchmarkResult; you: number | null; delay: number }) {
  const won = b.edgePts !== null && b.edgePts > 0;
  const edge = useCountUp(b.edgePts);
  const { choice, stake } = usePrefs();
  const sector = SECTORS.find((s) => s.slot === b.id)!;
  const ret = b.stats?.totalReturnPct ?? null;
  return (
    <div className="score-card" style={{ ['--accent' as string]: b.color, animationDelay: `${delay * 70}ms` }}>
      <div className="score-head">
        <span className="dot" />
        <span className="score-name">vs {b.label}</span>
        <label className="ref-swap" title={`Compare against another of ${sector.label.toLowerCase()}`}>
          Swap
          <select value={choice[b.id]} onChange={(e) => setReference(b.id, e.target.value)} aria-label={`Swap ${b.label} for another of ${sector.label.toLowerCase()}`}>
            {sector.options.map((o) => <option key={o.ref} value={o.ref}>{o.label}</option>)}
          </select>
        </label>
        {b.edgePts !== null && <span className={`badge ${won ? 'win' : 'loss'}`}>{won ? 'Ahead' : 'Behind'}</span>}
      </div>
      <div className={`score-edge ${tone(b.edgePts)}`}>{edge === null ? '–' : pct(edge, 1).replace('%', '')}<small> pts</small></div>
      {b.missing && <p className="score-missing">{b.missing === 'short' ? `${b.label} prices don’t go back far enough for this period.` : `${b.label} prices didn’t load. Try again shortly.`}</p>}
      <div className="score-meta">
        <span>{b.label} {pct(b.stats?.totalReturnPct)}</span>
        <span>You {pct(you)}</span>
      </div>
      {stake !== null && ret !== null && (
        <p className="score-stake">The same {usd(stake)} in {b.inSentence}: <b>{usd(stake * (1 + ret / 100))}</b></p>
      )}
      <div className="score-rel">
        <Stat
          k="Beta"
          v={b.rel.beta === null ? '–' : b.rel.beta.toFixed(2)}
          faint={b.rel.correlation !== null && Math.abs(b.rel.correlation) < 0.5}
          hint={`Roughly how much your portfolio moved for each 1% move in ${b.label}, based on daily moves. Not meaningful when correlation is under 0.5.`}
        />
        <Stat k="Correlation" v={b.rel.correlation === null ? '–' : b.rel.correlation.toFixed(2)} hint="1 means you move in lockstep, 0 means no relationship." />
      </div>
      <p className="score-via">via {b.via}</p>
    </div>
  );
}

function Stat({ k, v, hint, faint }: { k: string; v: string; hint: string; faint?: boolean }) {
  return (
    <div className={`stat ${faint ? 'faint' : ''}`} title={hint}>
      <span>{k}</span>
      <b>{v}</b>
    </div>
  );
}

/* ---------- Benchmarks ---------- */

type SeriesKey = 'totalReturnPct' | 'annualizedVolPct' | 'maxDrawdownPct' | 'sharpe' | 'worstDayPct';

function RiskPanel({ analysis, concentration }: { analysis: Analysis; concentration: State['concentration'] }) {
  const rows: { label: string; you: SeriesKey; hint: string; fmt: (n: number | null | undefined) => string; better: 'high' | 'low' }[] = [
    { label: 'Return', you: 'totalReturnPct', hint: 'Change from the start to the end of the period.', fmt: (n) => pct(n), better: 'high' },
    { label: 'Volatility', you: 'annualizedVolPct', hint: 'How much it swung, annualized.', fmt: (n) => pct(n, 0, false), better: 'low' },
    { label: 'Worst drop', you: 'maxDrawdownPct', hint: 'Largest drop from a peak, whether or not it recovered.', fmt: (n) => pct(n), better: 'high' },
    { label: 'Sharpe', you: 'sharpe', hint: 'Return per unit of volatility, annualized, assuming cash earns 0%. Less reliable over short periods.', fmt: (n) => (n === null || n === undefined ? '–' : n.toFixed(2).replace('-', '−')), better: 'high' },
    { label: 'Worst day', you: 'worstDayPct', hint: 'The worst single day in the period.', fmt: (n) => pct(n), better: 'high' },
  ];
  const [hint, setHint] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const shown = hint ?? pinned;
  const cols = [{ label: 'You', color: YOU_COLOR, stats: analysis.you }, ...analysis.benchmarks.map((b) => ({ label: b.label, color: b.color, stats: b.stats }))];

  return (
    <section className="card">
      <CardHead title="Risk, side by side" note="Tap or hover a row to see what it means. The best in each row is highlighted." />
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
            <div
              className={`risk-row ${shown === r.label ? 'is-on' : ''}`}
              role="row"
              key={r.label}
              onMouseEnter={() => setHint(r.label)}
              onMouseLeave={() => setHint(null)}
              onClick={() => setPinned((p) => (p === r.label ? null : r.label))}
            >
              <span role="rowheader">{r.label}</span>
              {vals.map((v, i) => <span key={i} role="cell" className={v !== null && v === best ? 'best' : ''}>{r.fmt(v)}</span>)}
            </div>
          );
        })}
      </div>
      <p className="risk-hint" aria-live="polite">
        {shown ? <><b>{shown}:</b> {rows.find((r) => r.label === shown)!.hint}</> : '\u00a0'}
      </p>
      <div className="conc">
        <Stat k="Largest holding" v={concentration.topSymbol ? `${concentration.topSymbol} ${pct(concentration.topSharePct, 0, false)}` : '–'} hint="Share of your portfolio in your largest position." />
        <Stat k="Effective holdings" v={concentration.effectiveHoldings.toFixed(1)} hint="How many equal-sized positions your portfolio acts like. Higher means more diversified." />
        <Stat k="In stablecoins" v={pct(concentration.stableSharePct, 0, false)} hint="Share of your portfolio held in dollar-pegged tokens." />
      </div>
    </section>
  );
}

function Movers({ analysis, windowLong }: { analysis: Analysis; windowLong: string }) {
  const movers = analysis.movers;
  // Biggest impact first, whichever way it went; holdings that barely moved the total are left out.
  const top = [...movers].filter((m) => Math.abs(m.contributionUsd) >= 0.5).sort((a, b) => Math.abs(b.contributionUsd) - Math.abs(a.contributionUsd)).slice(0, 7);
  const maxAbs = Math.max(1, ...top.map((m) => Math.abs(m.contributionUsd)));
  return (
    <section className="card">
      <CardHead title="What drove the return" note={`How much each holding added or lost over ${windowLong}, at today’s quantities.`} />
      {top.length === 0 ? <p className="muted">No holdings have full price history for this period.</p> : (
        <ul className="movers">
          {top.map((m, i) => (
            <li key={m.key}>
              <span className="sym">{m.symbol}</span>
              <span className="bar-wrap">
                <span className={`bar grow ${m.contributionUsd >= 0 ? 'up' : 'down'}`} style={{ width: `${(Math.abs(m.contributionUsd) / maxAbs) * 100}%`, animationDelay: `${i * 50}ms` }} />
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

/* ---------- Holdings ---------- */

const SLICE_COLORS = SERIES_COLORS;
/** Every token gets its own slice when they all fit; otherwise the smallest share one grey Other slice. */
const shownSlices = (n: number) => (n <= SLICE_COLORS.length ? n : SLICE_COLORS.length - 1);

function HoldingsTab({ state, regret, regretLoading, windowLong, types }: { state: State; regret: ApiRegret | null; regretLoading: boolean; windowLong: string; types: ReturnType<typeof useCoinTypes> }) {
  const pnl = state.portfolio?.pnl;
  const positions = useMemo(
    () => buildPositions(state.portfolio?.holdings ?? [], pnl && !('error' in pnl) ? pnl.tokens : null, regret, state.analysis?.movers ?? null),
    [state.portfolio, pnl, regret, state.analysis],
  );
  const stats = useMemo(() => positionStats(positions, regret), [positions, regret]);
  const [open, setOpen] = useState<string | null>(null);
  const colorOf = useMemo(() => {
    const m = new Map<string, string>();
    positions.slice(0, shownSlices(positions.length)).forEach((p, i) => m.set(p.key, SLICE_COLORS[i]));
    return m;
  }, [positions]);
  const chartDates = useMemo(() => state.analysis?.chart.map((r) => r.date) ?? null, [state.analysis]);
  // A tile in the summary opens that coin's row and brings it into view.
  const reveal = (key: string) => {
    setOpen(key);
    requestAnimationFrame(() => document.getElementById(rowId(key))?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  };
  return (
    <div className="stack holdings-tab">
      <div className="grid-2 is-even">
        <PositionsSummary stats={stats} regret={regret} loading={regretLoading} onSelect={reveal} windowLong={windowLong} />
        <Pnl state={state} />
      </div>
      <Holdings
        positions={positions}
        colorOf={colorOf}
        typeOf={types.typeOf}
        typesLoading={types.loading}
        open={open}
        onToggle={(key) => setOpen((o) => (o === key ? null : key))}
        windowLong={windowLong}
        detail={(p) => (
          <PositionDetail
            p={p}
            color={colorOf.get(p.key) ?? 'rgba(255,255,255,0.25)'}
            type={types.typeOf(p.key)}
            windowLong={windowLong}
            regret={regret}
            regretLoading={regretLoading}
            prices={state.analysis?.prices[p.key] ?? null}
            dates={chartDates}
          />
        )}
      />
    </div>
  );
}

const rowId = (key: string) => `holding-${key.replace(/[^a-z0-9]/gi, '')}`;

function TypeTag({ type }: { type: CoinType | null }) {
  if (!type || type === 'other') return null;
  return <span className="type-tag" style={{ '--tag': TYPE_COLORS[type] } as CSSProperties}>{COIN_TYPES[type].tag}</span>;
}

function Holdings({ positions, colorOf, typeOf, typesLoading, open, onToggle, windowLong, detail }: {
  positions: Position[];
  colorOf: Map<string, string>;
  typeOf: (key: string) => CoinType | null;
  typesLoading: boolean;
  open: string | null;
  onToggle: (key: string) => void;
  windowLong: string;
  detail: (p: Position) => ReactNode;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const [view, setView] = useState<'token' | 'type'>('token');
  const total = positions.reduce((a, p) => a + p.valueUsd, 0);
  const bySlice = useMemo(() => typeSlices(positions, typeOf), [positions, typeOf]);
  if (positions.length === 0) {
    return <section className="card"><CardHead title="Holdings" /><p className="muted">No priced tokens worth over $1 in this wallet right now.</p></section>;
  }
  const top = positions.slice(0, shownSlices(positions.length));
  const rest = total - top.reduce((a, p) => a + p.valueUsd, 0);
  const tokenSlices = [
    ...top.map((p) => ({ key: p.key, label: p.symbol, value: p.valueUsd, color: colorOf.get(p.key)! })),
    ...(rest > 0 ? [{ key: '__other', label: 'Other', value: rest, color: 'rgba(255,255,255,0.25)' }] : []),
  ];
  const byType = view === 'type';
  const sliceOf = (p: Position) => (byType ? typeOf(p.key) ?? 'other' : colorOf.has(p.key) ? p.key : '__other');
  const swatchOf = (p: Position) => (byType ? TYPE_COLORS[typeOf(p.key) ?? 'other'] : colorOf.get(p.key) ?? 'rgba(255,255,255,0.25)');
  const period = windowLong.replace(/^the /, '');
  const switchTo = (v: 'token' | 'type') => { setView(v); setHover(null); };
  return (
    <section className="card holdings-card">
      <CardHead title="Holdings" note={`${positions.length} tokens on Solana · tap one for its entry price and how it’s done`} />
      <div className="holdings-wide">
        <div className="holdings-side">
          <div className="seg" role="tablist" aria-label="Group the chart by">
            <button type="button" role="tab" aria-selected={!byType} className={!byType ? 'on' : ''} onClick={() => switchTo('token')}>By token</button>
            <button type="button" role="tab" aria-selected={byType} className={byType ? 'on' : ''} onClick={() => switchTo('type')}>By type</button>
          </div>
          <Donut
            key={view}
            slices={byType ? bySlice : tokenSlices}
            total={total}
            hover={hover}
            onHover={setHover}
            title={byType ? 'Portfolio by type' : 'Portfolio by token'}
            file={byType ? 'koku-holdings-by-type' : 'koku-holdings'}
          />
          {byType && (
            <p className="footnote">
              {typesLoading ? 'Reading each coin’s type from Coingecko.' : 'Types come from Coingecko’s categories. SOL counts as a layer 1, dollar coins as stablecoins.'}
            </p>
          )}
        </div>
        <div className="holdings-list" role="list" aria-label="Holdings">
          <div className="holding holding-head" aria-hidden="true">
            <span>Asset</span><span>Share</span><span className="h-col-entry">Avg buy</span><span className="h-col-ret">Return</span><span className="h-val-head">Value</span><span />
          </div>
          {positions.slice(0, 25).map((p, i) => {
            const key = sliceOf(p);
            const isOpen = open === p.key;
            const ret = p.sinceBuyPct !== null && !p.cash
              ? { v: p.sinceBuyPct, sub: 'since your buy' }
              : p.sinceFoundPct !== null && !p.cash
                ? { v: p.sinceFoundPct, sub: 'vs buys found' }
                : { v: p.windowReturnPct, sub: period };
            const entry = p.avgBuyUsd ?? p.foundAvgUsd;
            return (
              <div key={p.key} className={`holding-wrap ${isOpen ? 'is-open' : ''}`} role="listitem" id={rowId(p.key)}>
                <div
                  className={`holding ${hover && hover !== key ? 'dim' : ''} ${hover === key ? 'lit' : ''} ${isOpen ? 'sel' : ''}`}
                  role="button"
                  aria-expanded={isOpen}
                  tabIndex={0}
                  onClick={() => onToggle(p.key)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onToggle(p.key); } }}
                  onMouseEnter={() => setHover(key)}
                  onMouseLeave={() => setHover(null)}
                >
                  <div className="h-main">
                    <b><i className="swatch" style={{ background: swatchOf(p) }} />{p.symbol}<TypeTag type={typeOf(p.key)} /></b>
                    <span className="muted">{amount(p.amount)} · {price(p.priceUsd)}</span>
                  </div>
                  <div className="h-share">
                    <div className="h-alloc"><span className="grow" style={{ width: `${p.sharePct}%`, animationDelay: `${i * 30}ms` }} /></div>
                    <span>{pct(p.sharePct, 1, false)}</span>
                  </div>
                  <div className="h-col-entry h-num">
                    {p.cash ? <span className="muted">Cash</span>
                      : entry !== null ? <b className={p.avgBuyUsd === null ? 'is-found' : ''} title={p.avgBuyUsd === null ? `Average of the ${p.foundBuys} buy${p.foundBuys === 1 ? '' : 's'} Koku found; may miss older buys` : 'Your average buy price'}>{p.avgBuyUsd === null ? '~' : ''}{price(entry)}</b>
                      : <span className="muted">Not known</span>}
                  </div>
                  <div className="h-col-ret h-num">
                    <b className={tone(ret.v)}>{ret.v !== null ? pct(ret.v, 1) : '—'}</b>
                    <span className="muted">{ret.sub}</span>
                  </div>
                  <div className="h-val">
                    <b>{usd(p.valueUsd, { compact: true })}</b>
                    <span className={tone(p.change24hPct)}>{pct(p.change24hPct)} 24h</span>
                  </div>
                  <span className="h-chev" aria-hidden="true"><svg viewBox="0 0 16 16" width="14" height="14"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
                </div>
                {isOpen && <div className="holding-detail">{detail(p)}</div>}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

const day = (t: number) => {
  const d = new Date(t * 1000);
  const sameYear = d.getUTCFullYear() === new Date().getUTCFullYear();
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }), timeZone: 'UTC' });
};
const coverage = (r: ApiRegret) => r.partial
  ? `a sample of ${Math.round(r.coveredDays ?? r.windowDays)} days spread over the last 6 months, since this wallet trades too often to read in full`
  : 'the last 6 months';
const windowStart = (r: ApiRegret) => Date.parse(r.fetchedAt) / 1000 - r.windowDays * 86400;

function PositionsSummary({ stats, regret, loading, onSelect, windowLong }: { stats: PositionStats; regret: ApiRegret | null; loading: boolean; onSelect: (key: string) => void; windowLong: string }) {
  const vs = (n: number | null) => stats.rankBy === 'buy' ? `${pct(n, 0)} vs your buy` : `${pct(n, 0)} over ${windowLong}`;
  const metric = (p: Position) => (stats.rankBy === 'buy' ? p.sinceBuyPct : p.windowReturnPct);
  const tradesLabel = loading ? 'Loading' : stats.tradeCount === null ? 'Not available' : `${stats.tradeCount.toLocaleString('en-US')}${stats.tradesPartial ? '+' : ''}`;
  const held = stats.longestHeld;
  const tiles: { label: string; value: ReactNode; sub: ReactNode; key?: string | null; toneOf?: number | null }[] = [
    stats.tracked >= 2 || !stats.withWindow
      ? {
          label: 'In profit',
          value: stats.tracked ? `${stats.inProfit} of ${stats.tracked}` : 'n/a',
          sub: stats.tracked ? 'coins priced above your average buy' : 'No cost data for these coins',
        }
      : {
          label: 'Up this period',
          value: `${stats.upInWindow} of ${stats.withWindow}`,
          sub: `coins up over ${windowLong}`,
        },
    {
      label: stats.best && (metric(stats.best) ?? 0) < 0 ? 'Fell the least' : 'Best position',
      value: stats.best ? stats.best.symbol : 'n/a',
      sub: stats.best ? <span className={tone(metric(stats.best))}>{vs(metric(stats.best))}</span> : 'Needs price history',
      key: stats.best?.key,
    },
    {
      label: stats.worst && (metric(stats.worst) ?? 0) > 0 ? 'Gained the least' : 'Worst position',
      value: stats.worst ? stats.worst.symbol : 'n/a',
      sub: stats.worst ? <span className={tone(metric(stats.worst))}>{vs(metric(stats.worst))}</span> : 'Needs two coins with price history',
      key: stats.worst?.key,
    },
    { label: 'Trades', value: tradesLabel, sub: stats.tradesPartial ? 'swaps read from a busy wallet; it has more' : 'swaps in the last 6 months' },
    {
      label: 'Most traded',
      value: loading ? 'Loading' : stats.mostTraded?.symbol ?? 'n/a',
      sub: loading ? 'Reading your trades' : stats.mostTraded ? `${stats.mostTraded.trades} trades · ${usd(stats.mostTraded.volumeUsd, { compact: true })} volume${stats.tradesPartial ? ' in the sample' : ''}` : 'No trades found',
      key: stats.mostTraded?.key,
    },
    {
      label: regret?.partial ? 'Earliest buy found' : 'Longest held',
      value: loading ? 'Loading' : held?.position.symbol ?? 'n/a',
      sub: loading ? 'Reading your trades' : held
        ? held.since !== null ? (regret?.partial ? `${day(held.since)}, in the sampled trades` : `since ${day(held.since)}`) : `since before ${regret ? day(windowStart(regret)) : '6 months ago'}`
        : 'No buys of the coins you hold were found',
      key: held?.position.key,
    },
  ];
  return (
    <section className="card">
      <CardHead title="Your positions" note="SOL and stablecoins count as cash, so they’re left out" />
      <div className="pos-tiles">
        {tiles.map((t) => {
          const Tag = t.key ? 'button' : 'div';
          return (
            <Tag key={t.label} className={`pos-tile ${t.key ? 'is-link' : ''}`} {...(t.key ? { type: 'button' as const, onClick: () => onSelect(t.key!) } : {})}>
              <span className="pos-label">{t.label}</span>
              <b>{t.value}</b>
              <small>{t.sub}</small>
            </Tag>
          );
        })}
      </div>
      {regret && (
        <p className="footnote">
          Trade figures cover {coverage(regret)}. They include the coins you hold and the 12 this wallet traded most.
        </p>
      )}
    </section>
  );
}

function PositionDetail({ p, color, type, windowLong, regret, regretLoading, prices, dates }: { p: Position; color: string; type: CoinType | null; windowLong: string; regret: ApiRegret | null; regretLoading: boolean; prices: (number | null)[] | null; dates: string[] | null }) {
  const t = p.trades;
  const firstFound = p.tok?.buys.length ? Math.min(...p.tok.buys.map((f) => f.t)) : null;
  const heldLabel = !t ? '—'
    : regret?.partial ? (firstFound !== null ? day(firstFound) : '—')
    : t.heldSince !== null ? day(t.heldSince) : t.heldBefore ? `Before ${regret ? day(windowStart(regret)) : '6 months ago'}` : '—';
  const rows: { label: string; value: ReactNode }[] = [
    p.avgBuyUsd === null && p.foundAvgUsd !== null
      ? { label: 'Average of buys found', value: price(p.foundAvgUsd) }
      : { label: 'Your average buy', value: p.avgBuyUsd !== null ? price(p.avgBuyUsd) : 'Not known' },
    { label: 'Price now', value: price(p.priceUsd) },
    p.avgBuyUsd === null && p.sinceFoundPct !== null
      ? { label: 'Since those buys', value: <span className={tone(p.sinceFoundPct)}>{pct(p.sinceFoundPct)}</span> }
      : { label: 'Since your buy', value: <span className={tone(p.sinceBuyPct)}>{p.sinceBuyPct !== null ? pct(p.sinceBuyPct) : '—'}</span> },
    { label: windowLong.replace(/^the l/, 'L'), value: <span className={tone(p.windowReturnPct)}>{p.windowReturnPct !== null ? pct(p.windowReturnPct) : '—'}</span> },
    { label: 'Same period, in dollars', value: <span className={tone(p.windowChangeUsd)}>{p.windowChangeUsd !== null ? signedUsd(p.windowChangeUsd) : '—'}</span> },
    { label: 'Unrealized PnL', value: <span className={tone(p.unrealizedUsd)}>{signedUsd(p.unrealizedUsd)}</span> },
    { label: 'Realized PnL', value: <span className={tone(p.realizedUsd)}>{signedUsd(p.realizedUsd)}</span> },
    { label: 'Trades', value: t ? `${t.buys} buy${t.buys === 1 ? '' : 's'}, ${t.sells} sell${t.sells === 1 ? '' : 's'}` : regretLoading ? 'Loading' : 'None found' },
    { label: regret?.partial ? 'First buy found' : 'Holding since', value: heldLabel },
  ];
  return (
    <section className="position-card is-inline" aria-label={`${p.symbol} position`}>
      <div className="pd-head">
        <div>
          <span className="pos-label">{type && type !== 'other' ? COIN_TYPES[type].label : 'Position'}</span>
          <h3><i className="swatch" style={{ background: color }} />{p.symbol}<small>{p.name}</small></h3>
        </div>
        <div className="pd-value">
          <b>{usd(p.valueUsd)}</b>
          <span className="muted">{pct(p.sharePct, 1, false)} of portfolio · <span className={tone(p.change24hPct)}>{pct(p.change24hPct)} 24h</span></span>
        </div>
      </div>
      <PositionChart p={p} prices={prices} dates={dates} windowLong={windowLong} />
      <dl className="pd-grid">
        {rows.map((r) => (
          <div key={r.label}><dt>{r.label}</dt><dd>{r.value}</dd></div>
        ))}
      </dl>
      {p.cash && <p className="footnote">Koku treats {p.symbol} as cash, since it’s what this wallet trades with, so it’s left out of the position stats.</p>}
      {!p.cash && p.avgFrom === 'trades' && t?.heldSince != null && (
        <p className="footnote">Coingecko has no cost data for {p.symbol}, so the average buy is worked out from your buys since {day(t.heldSince)}.</p>
      )}
      {!p.cash && p.avgBuyUsd === null && p.foundAvgUsd !== null && (
        <p className="footnote">
          Coingecko has no cost data for {p.symbol}, and this wallet trades too often for Koku to read every swap. The average above is from the {p.foundBuys} buy{p.foundBuys === 1 ? '' : 's'} Koku found, so it may not match what you paid in total.
        </p>
      )}
      {!p.cash && p.avgBuyUsd === null && p.foundAvgUsd === null && t && !regretLoading && (
        <p className="footnote">Coingecko has no cost data for {p.symbol}, and Koku found no buys of it in {regret ? coverage(regret) : 'the trades it read'}, so your entry price isn’t known. It may have come in by transfer.</p>
      )}
      {!p.cash && !t && !regretLoading && regret && <p className="footnote">Koku found no swaps of {p.symbol} in {coverage(regret)}. It may have come in by transfer, or been bought before then.</p>}
    </section>
  );
}

/**
 * The coin's price with your buys and sells on it. Prefers Coingecko's daily
 * price for the chosen period; falls back to the trading pool's daily candles.
 */
function PositionChart({ p, prices, dates, windowLong }: { p: Position; prices: (number | null)[] | null; dates: string[] | null; windowLong: string }) {
  const W = 340;
  const H = 96;
  let pts: [number, number][] = [];
  let caption = '';
  if (prices && dates && prices.filter((v) => v !== null).length > 1) {
    pts = prices.flatMap((v, i) => (v === null ? [] : [[Date.parse(dates[i] + 'T00:00:00Z') / 1000, v] as [number, number]]));
    caption = `Price over ${windowLong}`;
  } else if (p.tok && p.tok.series.length >= 10) {
    pts = p.tok.series.map((q) => [q[0], q[2]] as [number, number]);
    caption = 'Price over the last 6 months';
  }
  if (pts.length < 2) return null;
  const t0 = pts[0][0];
  const t1 = pts[pts.length - 1][0] + 86400;
  const inRange = (f: { t: number }) => f.t >= t0 && f.t <= t1;
  const buys = (p.tok?.buys ?? []).filter(inRange);
  const sells = (p.tok?.sells ?? []).filter(inRange);
  const ref = [...pts.map((q) => q[1]), ...buys.map((f) => f.priceUsd), ...sells.map((f) => f.priceUsd), ...(p.avgBuyUsd ? [p.avgBuyUsd] : [])];
  const lo = Math.min(...ref);
  const hi = Math.max(...ref);
  const x = (t: number) => ((Math.min(Math.max(t, t0), t1) - t0) / Math.max(1, t1 - t0)) * W;
  const y = (v: number) => H - 6 - ((v - lo) / Math.max(1e-18, hi - lo)) * (H - 12);
  const line = pts.map((q, i) => `${i ? 'L' : 'M'}${x(q[0]).toFixed(1)} ${y(q[1]).toFixed(1)}`).join(' ');
  const area = `${line} L${x(pts[pts.length - 1][0]).toFixed(1)} ${H} L0 ${H} Z`;
  const up = pts[pts.length - 1][1] >= pts[0][1];
  const id = `pd-fill-${p.key.replace(/[^a-z0-9]/gi, '')}`;
  return (
    <figure className="pd-chart">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`${p.symbol} ${caption.toLowerCase()}, with your buys and sells`}>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={up ? '#5ed4a0' : '#ff7b72'} stopOpacity="0.22" />
            <stop offset="1" stopColor={up ? '#5ed4a0' : '#ff7b72'} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={area} fill={`url(#${id})`} />
        <path d={line} className={`pd-line ${up ? 'up' : 'down'}`} vectorEffect="non-scaling-stroke" />
        {p.avgBuyUsd !== null && <line x1="0" x2={W} y1={y(p.avgBuyUsd)} y2={y(p.avgBuyUsd)} className="pd-avg" vectorEffect="non-scaling-stroke" />}
      </svg>
      <div className="pd-dots" aria-hidden="true">
        {buys.map((f, i) => <i key={`b${i}`} className="buy" title={`Bought at ${price(f.priceUsd)}`} style={{ left: `${(x(f.t) / W) * 100}%`, top: `${(y(f.priceUsd) / H) * 100}%` }} />)}
        {sells.map((f, i) => <i key={`s${i}`} className="sell" title={`Sold at ${price(f.priceUsd)}`} style={{ left: `${(x(f.t) / W) * 100}%`, top: `${(y(f.priceUsd) / H) * 100}%` }} />)}
      </div>
      <figcaption>
        <span>{caption}</span>
        <span>
          {buys.length > 0 && <><i className="buy" />Buys</>}
          {sells.length > 0 && <><i className="sell" />Sells</>}
          {p.avgBuyUsd !== null && <><i className="avg" />Your average buy</>}
        </span>
      </figcaption>
    </figure>
  );
}

interface Slice { key: string; label: string; value: number; color: string }

function Donut({ slices, total, hover, onHover, title, file }: { slices: Slice[]; total: number; hover: string | null; onHover: (k: string | null) => void; title: string; file: string }) {
  const R = 70;
  const r = 48;
  const C = 90;
  let acc = 0;
  const arcs = slices.map((s) => {
    const a0 = (acc / total) * Math.PI * 2;
    acc += s.value;
    const a1 = (acc / total) * Math.PI * 2;
    return { ...s, a0, a1 };
  });
  const pt = (rad: number, a: number) => `${C + rad * Math.sin(a)} ${C - rad * Math.cos(a)}`;
  const path = (a0: number, a1: number, grow: number) => {
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const end = Math.min(a1, a0 + Math.PI * 2 - 1e-4);
    return `M${pt(R + grow, a0)} A${R + grow} ${R + grow} 0 ${large} 1 ${pt(R + grow, end)} L${pt(r, end)} A${r} ${r} 0 ${large} 0 ${pt(r, a0)} Z`;
  };
  const active = slices.find((s) => s.key === hover) ?? null;
  return (
    <ChartFrame title={title} file={file} className="donut-row">
      <svg className="donut" viewBox="0 0 180 180" width="180" height="180" role="img" aria-label={title} onMouseLeave={() => onHover(null)}>
        {arcs.map((s, i) => (
          <path
            key={s.key}
            d={path(s.a0, s.a1, hover === s.key ? 5 : 0)}
            fill={s.color}
            opacity={hover && hover !== s.key ? 0.25 : 1}
            className="slice"
            style={{ animationDelay: `${i * 60}ms` }}
            onMouseEnter={() => onHover(s.key)}
            onClick={() => onHover(hover === s.key ? null : s.key)}
          />
        ))}
        <text x={C} y={C - 4} textAnchor="middle" className="donut-label">{active ? active.label : 'Total'}</text>
        <text x={C} y={C + 16} textAnchor="middle" className="donut-value">
          {active ? `${((active.value / total) * 100).toFixed(1)}%` : usd(total, { compact: true })}
        </text>
      </svg>
      <ul className="donut-legend">
        {slices.map((s) => (
          <li key={s.key} className={hover === s.key ? 'lit' : hover ? 'dim' : ''} onMouseEnter={() => onHover(s.key)} onMouseLeave={() => onHover(null)} onClick={() => onHover(hover === s.key ? null : s.key)}>
            <i style={{ background: s.color }} /><span className="dl-name">{s.label}</span><b>{((s.value / total) * 100).toFixed(1)}%</b>
          </li>
        ))}
      </ul>
    </ChartFrame>
  );
}

const WSOL = 'So11111111111111111111111111111111111111112';
const NATIVE_SOL = '11111111111111111111111111111111';

function Pnl({ state }: { state: State }) {
  const pnl = state.portfolio?.pnl;
  if (!pnl) return null;
  if ('error' in pnl) {
    return (
      <section className="card">
        <CardHead title="Trading PnL" note="Based on your Solana trades" />
        <p className="muted">Trading PnL isn’t available for this wallet right now.</p>
      </section>
    );
  }
  // Unrealized PnL only on what the wallet holds now. Coingecko's own total also
  // counts coins the wallet no longer holds (sent out, or no longer priced),
  // which can dwarf the wallet itself, so it's mentioned rather than shown.
  const held = new Set((state.portfolio?.holdings ?? []).map((h) => (h.mint === NATIVE_SOL ? WSOL : h.mint)));
  const heldRows = pnl.tokens.filter((t) => held.has(t.mint) && t.unrealizedUsd !== null);
  const unrealizedHeld = heldRows.length ? heldRows.reduce((a, t) => a + (t.unrealizedUsd ?? 0), 0) : null;
  const total = state.portfolio?.totalValueUsd ?? 0;
  const cgUnrealized = pnl.unrealizedUsd;
  const offBook = cgUnrealized !== null && Math.abs(cgUnrealized - (unrealizedHeld ?? 0)) > Math.max(1000, total);

  // SOL and stablecoins are what this wallet trades with, not positions.
  const ranked = pnl.tokens
    .filter((t) => t.mint !== WSOL && !isStable(t.symbol))
    .map((t) => ({ ...t, total: (t.realizedUsd ?? 0) + (held.has(t.mint) ? t.unrealizedUsd ?? 0 : 0) }))
    .sort((a, b) => b.total - a.total);
  const best = ranked.slice(0, 3);
  const worst = ranked.slice(-3).reverse().filter((t) => !best.includes(t) && t.total < 0);
  return (
    <section className="card">
      <CardHead title="Trading PnL" note="Based on your Solana trades, via Coingecko" />
      <div className="pnl-top">
        <Big label="Realized (all time)" value={pnl.realizedUsd} />
        <Big
          label="Unrealized (current holdings)"
          value={unrealizedHeld}
          hint={unrealizedHeld === null ? 'Coingecko has no PnL data for these holdings' : undefined}
        />
      </div>
      <PnlList title="Best trades" rows={best} />
      {worst.length > 0
        ? <PnlList title="Worst trades" rows={worst} />
        : <p className="footnote">Coingecko lists only the 100 coins with the most realized profit, so losing trades may not appear.</p>}
      {offBook && (
        <p className="footnote">
          Koku leaves out {signedUsd(cgUnrealized)} in unrealized PnL that Coingecko reports on coins this wallet no longer holds, such as tokens sent elsewhere or no longer priced.
        </p>
      )}
    </section>
  );
}

function Big({ label, value, hint }: { label: string; value: number | null; hint?: string }) {
  return (
    <div className="big">
      <span>{label}</span>
      <b className={tone(value)}>{signedUsd(value)}</b>
      {hint && <small className="big-hint">{hint}</small>}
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

/* ---------- Shared ---------- */

export function CardHead({ title, note }: { title: string; note?: ReactNode }) {
  return (
    <header className="card-head">
      <h2>{title}</h2>
      {note && <p>{note}</p>}
    </header>
  );
}

export function Loading({ label, inline }: { label: string; inline?: boolean }) {
  return (
    <div className={inline ? 'loading inline' : 'loading'}>
      <span className="ruler"><i /><i /><i /><i /><i /></span>
      <span>{label}…</span>
    </div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <div className="card empty"><p>{children}</p></div>;
}

function HistoryProblem({ state }: { state: State }) {
  return (
    <div className="history-problem">
      <p>Price history didn’t load, so there’s nothing to compare yet.</p>
      <button className="btn btn-quiet sm" onClick={state.retryHistory}>Try again</button>
    </div>
  );
}

function Problem({ message }: { message: string }) {
  return <div className="problem card"><p>{message}</p></div>;
}
