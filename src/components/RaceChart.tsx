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
import { BENCHMARKS, YOU_COLOR, type Benchmark } from '../lib/benchmarks';
import { pct, usd } from '../lib/format';

type SeriesId = string;
interface Series { id: SeriesId; label: string; color: string; bench?: boolean }

/** Another wallet's line, rebased to 100 over the same dates as rows. */
export interface ExtraLine { id: string; label: string; color: string; values: (number | null)[] }

const YOU: Series = { id: 'you', label: 'Your portfolio', color: YOU_COLOR };

/** Rows are rebased to 100. Shown as a % change, or as dollars when a starting amount is set. */
const shown = (v: number, stake: number | null) => (stake === null ? pct(v - 100, Math.abs(v - 100) < 10 ? 1 : 0) : usd((stake * v) / 100));

const fmtDate = (d: string) =>
  new Date(d + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

export default function RaceChart({ rows, extra = [], references = BENCHMARKS, stake = null, title = 'Your portfolio vs gold, Bitcoin and the S&P 500' }: { rows: ChartRow[]; extra?: ExtraLine[]; references?: Benchmark[]; stake?: number | null; title?: string }) {
  const [hidden, setHidden] = useState<Set<SeriesId>>(new Set());
  const SERIES: Series[] = useMemo(
    () => [YOU, ...extra.map((e) => ({ id: e.id, label: e.label, color: e.color })), ...references.map((b) => ({ id: b.id, label: b.label, color: b.color, bench: true }))],
    [extra, references],
  );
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
        <span className="legend-note">{stake === null ? 'Change since the first day' : `Each line starts at ${usd(stake)}`}</span>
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
            tickFormatter={(v: number) => (stake === null ? pct(v - 100, 0) : usd((stake * v) / 100, { compact: true }))}
            tick={{ fill: 'var(--text-3)', fontSize: 11, fontFamily: 'var(--mono)' }}
            axisLine={false}
            tickLine={false}
            width={stake === null ? 56 : 72}
          />
          <ReferenceLine y={100} stroke="rgba(255,255,255,0.18)" strokeDasharray="3 4" />
          <Tooltip content={<ChartTooltip series={SERIES} stake={stake} />} cursor={{ stroke: 'rgba(255,255,255,0.15)' }} />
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

function ChartTooltip({ active, payload, label, series, stake }: { active?: boolean; payload?: TooltipPayload[]; label?: string; series: Series[]; stake: number | null }) {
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
            <b className={v >= 100 ? 'up' : 'down'}>{shown(v, stake)}</b>
          </div>
        );
      })}
    </div>
  );
}
