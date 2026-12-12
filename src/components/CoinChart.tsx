import { CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis } from 'recharts';
import type { RegretToken } from '../lib/regret';
import { price, usd } from '../lib/format';

const fmtDay = (ms: number) => new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

interface Point { t: number; close: number; kind?: 'buy' | 'sell'; usd?: number }

/** One coin's daily close with every buy and sell you made on it. */
export default function CoinChart({ tok }: { tok: RegretToken }) {
  const line: Point[] = tok.series.map(([t, , close]) => ({ t: t * 1000, close }));
  if (line.length < 2) return <p className="muted small">No daily price history for this coin.</p>;
  const t0 = line[0].t;
  const t1 = line[line.length - 1].t;
  const inRange = (t: number) => t * 1000 >= t0 && t * 1000 <= t1 + 86_400_000;
  const sells: Point[] = tok.sells.filter((f) => inRange(f.t)).map((f) => ({ t: f.t * 1000, close: f.priceUsd, kind: 'sell', usd: f.usd }));
  const buys: Point[] = tok.buys.filter((f) => inRange(f.t)).map((f) => ({ t: f.t * 1000, close: f.priceUsd, kind: 'buy', usd: f.usd }));
  const peak = line.reduce((a, p) => (p.close > a.close ? p : a), line[0]);

  return (
    <div className="coin-chart">
      <div className="legend">
        <span className="legend-item static"><i style={{ background: 'rgba(255,255,255,0.7)' }} />{tok.symbol} daily close</span>
        {buys.length > 0 && <span className="legend-item static"><i className="pt" style={{ background: 'var(--up)' }} />Your buys</span>}
        {sells.length > 0 && <span className="legend-item static"><i className="pt" style={{ background: 'var(--down)' }} />Your sells</span>}
        <span className="legend-note">Peak {price(peak.close)} on {fmtDay(peak.t)}</span>
      </div>
      <ResponsiveContainer width="100%" height={220}>
        <ComposedChart data={line} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
          <XAxis dataKey="t" type="number" domain={[t0, t1]} tickFormatter={fmtDay} tick={{ fill: 'var(--text-3)', fontSize: 11 }} axisLine={false} tickLine={false} minTickGap={40} />
          <YAxis dataKey="close" domain={['auto', 'auto']} tickFormatter={(v: number) => price(v)} tick={{ fill: 'var(--text-3)', fontSize: 11, fontFamily: 'var(--mono)' }} axisLine={false} tickLine={false} width={70} />
          <ReferenceLine x={peak.t} stroke="rgba(255,255,255,0.18)" strokeDasharray="3 4" />
          <Tooltip content={<CoinTip symbol={tok.symbol} />} cursor={{ stroke: 'rgba(255,255,255,0.15)' }} />
          <Line type="monotone" dataKey="close" stroke="rgba(255,255,255,0.75)" strokeWidth={1.6} dot={false} animationDuration={700} />
          {buys.length > 0 && <Scatter data={buys} dataKey="close" fill="var(--up)" shape={<Dot />} />}
          {sells.length > 0 && <Scatter data={sells} dataKey="close" fill="var(--down)" shape={<Dot />} />}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

function Dot(props: { cx?: number; cy?: number; fill?: string }) {
  const { cx, cy, fill } = props;
  if (cx === undefined || cy === undefined) return null;
  return <circle cx={cx} cy={cy} r={4} fill={fill} stroke="var(--bg)" strokeWidth={1.5} className="trade-dot" />;
}

function CoinTip({ active, payload, symbol }: { active?: boolean; payload?: { payload: Point }[]; symbol: string }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <div className="tt-date">{fmtDay(p.t)}</div>
      {p.kind ? (
        <div className="tt-row"><i style={{ background: p.kind === 'buy' ? 'var(--up)' : 'var(--down)' }} />You {p.kind === 'buy' ? 'bought' : 'sold'} {usd(p.usd, { compact: true })}<b>{price(p.close)}</b></div>
      ) : (
        <div className="tt-row"><i style={{ background: 'rgba(255,255,255,0.7)' }} />{symbol}<b>{price(p.close)}</b></div>
      )}
    </div>
  );
}
