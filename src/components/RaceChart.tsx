import { useMemo, useState } from 'react';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ChartRow } from '../lib/useKoku';
import ChartFrame from './ChartFrame';
import { BENCHMARKS, YOU_COLOR } from '../lib/benchmarks';

type SeriesId = string;
interface Series { id: SeriesId; label: string; color: string; bench?: boolean }

/** Another wallet's line, rebased to 100 over the same dates as rows. */
export interface ExtraLine { id: string; label: string; color: string; values: (number | null)[] }

const BASE: Series[] = [
  { id: 'you', label: 'Your portfolio', color: YOU_COLOR },
  ...BENCHMARKS.map((b) => ({ id: b.id, label: b.label, color: b.color, bench: true })),
];

const fmtDate = (d: string) =>
  new Date(d + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

export default function RaceChart({ rows, extra = [], title = 'Your portfolio vs gold, Bitcoin and the S&P 500' }: { rows: ChartRow[]; extra?: ExtraLine[]; title?: string }) {
  const [hidden, setHidden] = useState<Set<SeriesId>>(new Set());
  const SERIES: Series[] = useMemo(() => [BASE[0], ...extra.map((e) => ({ id: e.id, label: e.label, color: e.color })), ...BASE.slice(1)], [extra]);
  const data = useMemo(
    () => (extra.length ? rows.map((r, i) => ({ ...r, ...Object.fromEntries(extra.map((e) => [e.id, e.values[i] ?? null])) })) : rows),
    [rows, extra],
  );
  const toggle = (id: SeriesId) =>
    setHidden((h) => {
      const next = new Set(h);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });

  return (
    <ChartFrame title={title} file="koku-race" className="race-chart" mark>
      <div className="legend" role="group" aria-label="Show or hide lines">
        {SERIES.map((s) => (
          <button
            key={s.id}
            className={`legend-item ${hidden.has(s.id) ? 'off' : ''}`}
            onClick={() => toggle(s.id)}
            aria-pressed={!hidden.has(s.id)}
          >
            <i style={{ background: s.color }} /> {s.label}
          </button>
        ))}
        <span className="legend-note">$100 at the start of the window</span>
      </div>
      <ResponsiveContainer width="100%" height={340}>
        <ComposedChart data={data} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="youFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={YOU_COLOR} stopOpacity={0.28} />
              <stop offset="100%" stopColor={YOU_COLOR} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
          <XAxis
            dataKey="date"
            tickFormatter={fmtDate}
            tick={{ fill: 'var(--text-3)', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            minTickGap={40}
          />
          <YAxis
            domain={['auto', 'auto']}
            tickFormatter={(v: number) => `$${Math.round(v)}`}
            tick={{ fill: 'var(--text-3)', fontSize: 11, fontFamily: 'var(--mono)' }}
            axisLine={false}
            tickLine={false}
            width={56}
          />
          <ReferenceLine y={100} stroke="rgba(255,255,255,0.18)" strokeDasharray="3 4" />
          <Tooltip content={<ChartTooltip series={SERIES} />} cursor={{ stroke: 'rgba(255,255,255,0.15)' }} />
          {!hidden.has('you') && (
            <Area type="monotone" dataKey="you" stroke="none" fill="url(#youFill)" connectNulls isAnimationActive={false} />
          )}
          {SERIES.filter((s) => s.id !== 'you' && !hidden.has(s.id)).map((s) => (
            <Line key={s.id} type="monotone" dataKey={s.id} stroke={s.color} strokeWidth={s.bench ? 1.6 : 2} dot={false} connectNulls strokeOpacity={s.bench ? 0.85 : 0.95} />
          ))}
          {!hidden.has('you') && (
            <Line type="monotone" dataKey="you" stroke={YOU_COLOR} strokeWidth={2.6} dot={false} connectNulls />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

interface TooltipPayload { dataKey: string; value: number | null }

function ChartTooltip({ active, payload, label, series }: { active?: boolean; payload?: TooltipPayload[]; label?: string; series: Series[] }) {
  if (!active || !payload?.length || !label) return null;
  const seen = new Set<string>();
  const rows = payload.filter((p) => p.value !== null && !seen.has(p.dataKey) && seen.add(p.dataKey));
  rows.sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  return (
    <div className="chart-tooltip">
      <div className="tt-date">{fmtDate(label)}</div>
      {rows.map((p) => {
        const s = series.find((x) => x.id === p.dataKey);
        if (!s) return null;
        const v = p.value as number;
        return (
          <div key={p.dataKey} className="tt-row">
            <i style={{ background: s.color }} />
            <span>{s.label}</span>
            <b className={v >= 100 ? 'up' : 'down'}>${v.toFixed(2)}</b>
          </div>
        );
      })}
    </div>
  );
}
