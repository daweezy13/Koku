import ChartFrame from './ChartFrame';
import { CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { RegretToken } from '../lib/regret';
import { price, usd } from '../lib/format';

const fmtDay = (ms: number) => new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

interface Point { t: number; close?: number; buy?: number; sell?: number; usd?: number }

/** One coin's daily close with every buy and sell you made on it. */
export default function CoinChart({ tok }: { tok: RegretToken }) {
  const line: { t: number; close: number }[] = tok.series.map(([t, , close]) => ({ t: t * 1000, close }));
  if (line.length < 2) return <p className="muted small">No daily price history for this coin.</p>;
  const t0 = line[0].t;
  const t1 = line[line.length - 1].t;
  const inRange = (t: number) => t * 1000 >= t0 && t * 1000 <= t1 + 86_400_000;
  const sells: Point[] = tok.sells.filter((f) => inRange(f.t)).map((f) => ({ t: f.t * 1000, sell: f.priceUsd, usd: f.usd }));
  const buys: Point[] = tok.buys.filter((f) => inRange(f.t)).map((f) => ({ t: f.t * 1000, buy: f.priceUsd, usd: f.usd }));
  // One sorted array: the close line skips the trade rows, the trade lines draw only dots.
  const rows: Point[] = [...line, ...buys, ...sells].sort((a, b) => a.t - b.t);
  // Match the "At the top" column: the highest daily high from the day after the first sale.
  const firstSale = tok.sells.length ? (Math.floor(tok.sells[0].t / 86400) + 1) * 86400 : null;
  const after = firstSale === null ? [] : tok.series.filter(([t]) => t >= firstSale);
  const peak = after.length
    ? after.reduce((a, [t, high]) => (high > a.high ? { t: t * 1000, high } : a), { t: after[0][0] * 1000, high: after[0][1] })
    : null;

  return (
    <ChartFrame title={`${tok.symbol}: price, with your buys and sells`} file={`koku-${tok.symbol.toLowerCase().replace(/[^a-z0-9]+/g, '')}`} className="coin-chart">
      <div className="legend">
        <span className="legend-item static"><i style={{ background: 'rgba(255,255,255,0.7)' }} />{tok.symbol} daily close</span>
        {buys.length > 0 && <span className="legend-item static"><i className="pt" style={{ background: 'var(--up)' }} />Your buys</span>}
        {sells.length > 0 && <span className="legend-item static"><i className="pt" style={{ background: 'var(--down)' }} />Your sells</span>}
        {peak && <span className="legend-note">High after you sold: {price(peak.high)} on {fmtDay(peak.t)}</span>}
      </div>
      <ResponsiveContainer width="100%" height={220}>
        <ComposedChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
          <XAxis dataKey="t" type="number" domain={[t0, t1]} tickFormatter={fmtDay} tick={{ fill: 'var(--text-3)', fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={40} />
          <YAxis domain={['auto', 'auto']} tickFormatter={(v: number) => price(v)} tick={{ fill: 'var(--text-3)', fontSize: 11, fontFamily: 'var(--mono)' }} axisLine={false} tickLine={false} width={70} />
          {peak && <ReferenceLine x={peak.t} stroke="rgba(255,255,255,0.18)" strokeDasharray="3 4" />}
          <Tooltip content={<CoinTip symbol={tok.symbol} />} cursor={{ stroke: 'rgba(255,255,255,0.15)' }} />
          <Line type="monotone" dataKey="close" stroke="rgba(255,255,255,0.75)" strokeWidth={1.6} dot={false} connectNulls animationDuration={700} />
          {buys.length > 0 && <Line dataKey="buy" stroke="none" dot={<Dot fill="var(--up)" />} activeDot={false} isAnimationActive={false} legendType="none" />}
          {sells.length > 0 && <Line dataKey="sell" stroke="none" dot={<Dot fill="var(--down)" />} activeDot={false} isAnimationActive={false} legendType="none" />}
        </ComposedChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}

function Dot(props: { cx?: number | null; cy?: number | null; fill?: string; value?: unknown }) {
  const { cx, cy, fill, value } = props;
  if (cx == null || cy == null || value == null || !Number.isFinite(cy)) return <g />;
  return <circle cx={cx} cy={cy} r={4} fill={fill} stroke="var(--bg)" strokeWidth={1.5} className="trade-dot" />;
}

function CoinTip({ active, payload, symbol }: { active?: boolean; payload?: { payload: Point }[]; symbol: string }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  const trade = p.buy !== undefined ? 'buy' : p.sell !== undefined ? 'sell' : null;
  return (
    <div className="chart-tooltip">
      <div className="tt-date">{fmtDay(p.t)}</div>
      {trade ? (
        <div className="tt-row"><i style={{ background: trade === 'buy' ? 'var(--up)' : 'var(--down)' }} />You {trade === 'buy' ? 'bought' : 'sold'} {usd(p.usd, { compact: true })}<b>{price(trade === 'buy' ? p.buy : p.sell)}</b></div>
      ) : (
        <div className="tt-row"><i style={{ background: 'rgba(255,255,255,0.7)' }} />{symbol}<b>{price(p.close)}</b></div>
      )}
    </div>
  );
}
