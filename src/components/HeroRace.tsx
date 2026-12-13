import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { BENCHMARKS, YOU_COLOR } from '../lib/benchmarks';
import { pct, usd } from '../lib/format';

// The landing page's example card: a made-up portfolio racing the three
// benchmarks. It plays on its own like a short clip, and anyone can scrub it
// or switch the window. Every number here is illustrative, never real data.

const VIEWS = [
  { label: '30D', days: 30, end: 11_210, you: 6.2, bench: [2.1, 9.8, 1.9] },
  { label: '90D', days: 90, end: 12_480, you: 18.4, bench: [8.7, 21.5, 7.2] },
  { label: '1Y', days: 365, end: 21_930, you: 64.0, bench: [31.2, 48.0, 17.5] },
] as const;
const POINTS = 61;
const PLAY_MS = 5200;
const HOLD_MS = 2600;

// Small seeded random walk that lands exactly on `endPct`.
function walk(seed: number, endPct: number, wobble: number): number[] {
  let s = seed;
  const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; };
  const raw = [0];
  for (let i = 1; i < POINTS; i++) raw.push(raw[i - 1] + rand() * wobble);
  const drift = raw[POINTS - 1];
  return raw.map((v, i) => v - (drift * i) / (POINTS - 1) + (endPct * i) / (POINTS - 1));
}

export default function HeroRace() {
  const [view, setView] = useState(1);
  const [pos, setPos] = useState(0); // 0..POINTS-1, where the cursor sits
  const [scrubbing, setScrubbing] = useState(false);
  const reduced = useRef(typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const v = VIEWS[view];

  const series = useMemo(() => {
    const wob = v.days === 365 ? 9 : v.days === 90 ? 6 : 3;
    return [
      { id: 'you', label: 'You', color: YOU_COLOR, values: walk(7 + view, v.you, wob * 1.4) },
      ...BENCHMARKS.map((b, i) => ({ id: b.id, label: b.short, color: b.color, values: walk(31 * (i + 2) + view, v.bench[i], wob * (b.id === 'btc' ? 1.5 : 0.6)) })),
    ];
  }, [v, view]);

  const all = series.flatMap((s) => s.values);
  const lo = Math.min(...all) - 2;
  const hi = Math.max(...all) + 2;
  const x = (i: number) => (i / (POINTS - 1)) * 100;
  const y = (val: number) => 100 - ((val - lo) / (hi - lo)) * 100;
  const path = (vals: number[]) => vals.map((val, i) => `${i ? 'L' : 'M'}${x(i).toFixed(2)} ${y(val).toFixed(2)}`).join(' ');

  // Autoplay: draw the race left to right, hold, then start over. Pauses while scrubbing.
  useEffect(() => {
    if (scrubbing) return;
    if (reduced.current) { setPos(POINTS - 1); return; }
    let raf = 0;
    let t0 = 0;
    const tick = (t: number) => {
      if (!t0) t0 = t;
      const e = (t - t0) % (PLAY_MS + HOLD_MS);
      const k = Math.min(1, e / PLAY_MS);
      const eased = 1 - Math.pow(1 - k, 2.2);
      setPos(eased * (POINTS - 1));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [scrubbing, view]);

  const scrub = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const f = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    setScrubbing(true);
    setPos(f * (POINTS - 1));
  };

  const i = Math.round(pos);
  const at = (s: (typeof series)[number]) => s.values[Math.min(POINTS - 1, i)];
  const you = at(series[0]);
  const start = v.end / (1 + v.you / 100);
  const value = start * (1 + you / 100);
  const day = Math.round((i / (POINTS - 1)) * v.days);
  const clip = x(pos);

  return (
    <figure className="preview hero-race" aria-label="Example: a made-up portfolio racing gold, Bitcoin and the S&P 500">
      <div className="preview-top">
        <span className="eyebrow">Example portfolio</span>
        <div className="preview-pills" role="radiogroup" aria-label="Window">
          {VIEWS.map((w, n) => (
            <button key={w.label} role="radio" aria-checked={n === view} className={n === view ? 'on' : ''} onClick={() => { setView(n); setScrubbing(false); }}>{w.label}</button>
          ))}
        </div>
      </div>
      <div className="preview-value">
        {usd(value)}<small className={you >= 0 ? 'up' : 'down'}>{pct(you)}</small>
        <span className="preview-day">{day === 0 ? 'Start' : `Day ${day} of ${v.days}`}</span>
      </div>

      <div
        className={`race-stage ${scrubbing ? 'live' : ''}`}
        onPointerMove={scrub}
        onPointerDown={scrub}
        onPointerLeave={() => setScrubbing(false)}
      >
        <svg className="race-art" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <line className="race-zero" x1="0" x2="100" y1={y(0)} y2={y(0)} />
          {series.slice().reverse().map((s) => (
            <g key={s.id}>
              <path d={path(s.values)} stroke={s.color} className="race-ghost" />
              <path d={path(s.values.slice(0, Math.floor(pos) + 1).concat(pos % 1 ? [s.values[Math.floor(pos)] + (s.values[Math.ceil(pos)] - s.values[Math.floor(pos)]) * (pos % 1)] : []))}
                stroke={s.color} className={s.id === 'you' ? 'race-you' : 'race-line'} />
            </g>
          ))}
        </svg>
        <div className="race-cursor" style={{ left: `${clip}%` }} />
        {series.map((s) => (
          <i key={s.id} className={`race-dot ${s.id === 'you' ? 'you' : ''}`} style={{ left: `${clip}%`, top: `${y(at(s))}%`, background: s.color }} />
        ))}
        {!scrubbing && <span className="race-hint">Drag across to replay</span>}
      </div>

      <div className="preview-chips">
        {series.slice(1).map((s) => {
          const edge = you - at(s);
          return (
            <span key={s.id} style={{ ['--accent' as string]: s.color }}>
              <i />vs {s.label} <b className={edge >= 0 ? 'up' : 'down'}>{edge >= 0 ? '+' : '−'}{Math.abs(edge).toFixed(1)}</b>
            </span>
          );
        })}
      </div>
    </figure>
  );
}
