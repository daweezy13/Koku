import { useState } from 'react';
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
import { BENCHMARKS, YOU_COLOR } from '../lib/benchmarks';

type SeriesId = 'you' | 'gold' | 'btc' | 'spx';

const SERIES: { id: SeriesId; label: string; color: string }[] = [
  { id: 'you', label: 'Your portfolio', color: YOU_COLOR },
  ...BENCHMARKS.map((b) => ({ id: b.id as SeriesId, label: b.label, color: b.color })),
];

const fmtDate = (d: string) =>
  new Date(d + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

export default function RaceChart({ rows }: { rows: ChartRow[] }) {
  const [hidden, setHidden] = useState<Set<SeriesId>>(new Set());
  const toggle = (id: SeriesId) =>
    setHidden((h) => {
      const next = new Set(h);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });

  return (
    <div className="race-chart">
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
        <ComposedChart data={rows} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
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
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: 'rgba(255,255,255,0.15)' }} />
          {!hidden.has('you') && (
            <Area type="monotone" dataKey="you" stroke="none" fill="url(#youFill)" connectNulls isAnimationActive={false} />
          )}
          {SERIES.filter((s) => s.id !== 'you' && !hidden.has(s.id)).map((s) => (
            <Line key={s.id} type="monotone" dataKey={s.id} stroke={s.color} strokeWidth={1.6} dot={false} connectNulls strokeOpacity={0.85} />
          ))}
          {!hidden.has('you') && (
            <Line type="monotone" dataKey="you" stroke={YOU_COLOR} strokeWidth={2.6} dot={false} connectNulls />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

interface TooltipPayload { dataKey: string; value: number | null }

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: TooltipPayload[]; label?: string }) {
  if (!active || !payload?.length || !label) return null;
  const seen = new Set<string>();
  const rows = payload.filter((p) => p.value !== null && !seen.has(p.dataKey) && seen.add(p.dataKey));
  rows.sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  return (
    <div className="chart-tooltip">
      <div className="tt-date">{fmtDate(label)}</div>
      {rows.map((p) => {
        const s = SERIES.find((x) => x.id === p.dataKey)!;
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
