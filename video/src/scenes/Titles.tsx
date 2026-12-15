import React from 'react';
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Background, Em, EndpointChip, KokuMark, useRise } from '../components';
import { c, fonts } from '../theme';

const center: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  textAlign: 'center',
};

const clampOpts = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

export type Stake = { label: string; pct: number; color: string };

const money = (v: number) => `$${v.toFixed(2)}`;

/**
 * The opening: $100 put into each benchmark at the start of the period, and what it is worth now.
 * One question at a time, each answered by a bar and a figure from the captured app.
 */
export const Hindsight: React.FC<{ frames: number; days: number; stakes: Stake[]; questions: React.ReactNode[]; asOf: string }> = ({
  frames,
  days,
  stakes,
  questions,
  asOf,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const eyebrow = useRise(2);
  // Each stake gets an equal share of the scene, after a short lead.
  const step = (frames - 20) / stakes.length;
  const starts = stakes.map((_, i) => Math.round(8 + i * step));
  const top = Math.max(100, ...stakes.map((s) => 100 + s.pct));
  const track = 1050;

  return (
    <AbsoluteFill>
      <Background />
      <div style={{ position: 'absolute', left: 150, top: 110, right: 150 }}>
        <div
          style={{
            ...eyebrow,
            font: `500 20px ${fonts.mono}`,
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
            color: c.gold400,
          }}
        >
          {days} days ago · $100
        </div>
        <div style={{ position: 'relative', height: 250, marginTop: 26 }}>
          {questions.map((q, i) => {
            const on = spring({ frame: frame - starts[i], fps, config: { damping: 200 }, durationInFrames: 20 });
            const off = i === questions.length - 1 ? 1 : interpolate(frame, [starts[i + 1] - 8, starts[i + 1]], [1, 0], clampOpts);
            return (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  inset: 0,
                  opacity: on * off,
                  transform: `translateY(${(1 - on) * 26}px)`,
                  font: `400 112px/1.04 ${fonts.serif}`,
                  letterSpacing: '-0.03em',
                  color: c.ivory,
                }}
              >
                {q}
              </div>
            );
          })}
        </div>
      </div>

      <div style={{ position: 'absolute', left: 150, top: 424, right: 150 }}>
        <div style={{ ...useRise(starts[0] + 14, 10), display: 'flex', alignItems: 'flex-end', height: 46, font: `500 20px ${fonts.mono}`, letterSpacing: '0.14em', textTransform: 'uppercase' }}>
          <div style={{ width: 300 }} />
          <div style={{ position: 'relative', width: track, height: '100%' }}>
            <span style={{ position: 'absolute', right: track - (track * 100) / top + 14, bottom: 0, color: c.slate500, whiteSpace: 'nowrap' }}>$100, {days} days ago</span>
          </div>
          <div style={{ flex: 1, textAlign: 'right', color: c.gold400 }}>Worth today</div>
        </div>
        {stakes.map((s, i) => {
          const local = frame - starts[i] - 14;
          const show = spring({ frame: local, fps, config: { damping: 200 }, durationInFrames: 18 });
          const grow = interpolate(local, [6, 46], [0, 1], { ...clampOpts, easing: (t) => 1 - (1 - t) ** 3 });
          const value = 100 + s.pct * grow;
          const yours = i === stakes.length - 1;
          return (
            <div key={s.label} style={{ display: 'flex', alignItems: 'center', height: 112, opacity: show, transform: `translateY(${(1 - show) * 18}px)` }}>
              <div style={{ width: 300, font: `${yours ? 600 : 500} 36px ${fonts.sans}`, color: yours ? c.gold300 : c.ivory }}>{s.label}</div>
              <div style={{ position: 'relative', width: track, height: 26, borderRadius: 13, background: 'rgba(160,180,220,0.08)' }}>
                <div
                  style={{
                    width: (track * value) / top,
                    height: '100%',
                    borderRadius: 13,
                    background: s.color,
                    boxShadow: yours ? `0 0 28px -4px ${s.color}` : undefined,
                  }}
                />
                <div style={{ position: 'absolute', left: (track * 100) / top - 1, top: -14, bottom: -14, borderLeft: `2px dashed ${c.slate500}` }} />
              </div>
              <div style={{ flex: 1, textAlign: 'right', font: `500 60px ${fonts.mono}`, letterSpacing: '-0.03em', color: value < 100 ? c.down : c.up }}>
                {money(value)}
              </div>
            </div>
          );
        })}
      </div>

      <div style={{ position: 'absolute', left: 150, bottom: 56, right: 150, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <EndpointChip endpoint={{ source: 'coingecko', call: 'GET /coins/{id}/market_chart' }} note={`daily prices to ${asOf}`} />
        <div style={{ font: `400 20px ${fonts.sans}`, color: c.slate500 }}>
          Real figures from koku-app.vercel.app. The wallet line is the demo wallet’s coins of today, held the whole time. Not financial advice.
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** The name, said once. */
export const Sting: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const mark = spring({ frame, fps, config: { damping: 12, stiffness: 120 } });
  const word = spring({ frame: frame - 8, fps, config: { damping: 200 }, durationInFrames: 24 });
  const tag = useRise(24);
  return (
    <AbsoluteFill style={center}>
      <Background glow={1.3} />
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 26 }}>
        <KokuMark size={150} style={{ transform: `scale(${mark}) rotate(${(1 - mark) * -20}deg)` }} />
        <div style={{ font: `600 150px ${fonts.sans}`, letterSpacing: '-0.045em', color: c.ivory, opacity: word, clipPath: `inset(0 ${(1 - word) * 100}% 0 0)` }}>
          koku
        </div>
      </div>
      <div style={{ ...tag, marginTop: 34, font: `400 54px ${fonts.serif}`, letterSpacing: '-0.02em', color: c.ivory }}>
        Your Solana wallet, in <Em>hindsight</Em>.
      </div>
    </AbsoluteFill>
  );
};

const Handset: React.FC<{ src: string; left: number; top: number; delay: number }> = ({ src, left, top, delay }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rise = spring({ frame: frame - delay, fps, config: { damping: 200 }, durationInFrames: 30 });
  const w = 372;
  return (
    <div
      style={{
        position: 'absolute',
        left,
        top: top + (1 - rise) * 60,
        opacity: rise,
        padding: 11,
        borderRadius: 56,
        background: c.ink800,
        border: `1px solid ${c.line2}`,
        boxShadow: '0 40px 120px -30px rgba(0,0,0,0.85), 0 0 90px -40px rgba(255,197,61,0.35)',
      }}
    >
      <Img src={staticFile(`screens/${src}`)} style={{ width: w, height: Math.round((w * 844) / 390), borderRadius: 45, display: 'block' }} />
    </div>
  );
};

export const Phone: React.FC = () => {
  const head = useRise(4);
  const sub = useRise(14);
  return (
    <AbsoluteFill>
      <Background />
      <div style={{ position: 'absolute', left: 150, top: 380, width: 760 }}>
        <div style={{ ...head, font: `400 104px/1.02 ${fonts.serif}`, letterSpacing: '-0.03em', color: c.ivory }}>
          Works on your <Em>phone</Em> too.
        </div>
        <div style={{ ...sub, marginTop: 30, font: `400 32px/1.45 ${fonts.sans}`, color: c.slate300 }}>
          The same five views, laid out for one hand.
        </div>
      </div>
      <Handset src="phone.jpg" left={960} top={150} delay={6} />
      <Handset src="phone-benchmarks.jpg" left={1400} top={96} delay={14} />
    </AbsoluteFill>
  );
};

export const Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const mark = spring({ frame, fps, config: { damping: 14, stiffness: 110 } });
  const q = useRise(14);
  const url = useRise(30);
  const foot = useRise(44);
  const shine = interpolate(frame, [40, 110], [-30, 130], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={center}>
      <Background glow={1.4} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 20, transform: `scale(${0.85 + mark * 0.15})`, opacity: mark }}>
        <KokuMark size={104} />
        <div style={{ font: `600 104px ${fonts.sans}`, letterSpacing: '-0.045em', color: c.ivory }}>koku</div>
      </div>
      <div style={{ ...q, marginTop: 36, font: `400 64px ${fonts.serif}`, letterSpacing: '-0.02em', color: c.ivory }}>
        See what your wallet could have <Em>been</Em>.
      </div>
      <div
        style={{
          ...url,
          marginTop: 48,
          padding: '20px 40px',
          borderRadius: 999,
          font: `600 38px ${fonts.sans}`,
          color: c.ink950,
          background: `linear-gradient(100deg, ${c.gold300} ${shine - 30}%, ${c.gold200} ${shine}%, ${c.gold400} ${shine + 30}%)`,
          boxShadow: '0 18px 60px -18px rgba(255,197,61,0.7)',
        }}
      >
        koku-app.vercel.app
      </div>
      <div
        style={{
          ...foot,
          marginTop: 56,
          display: 'flex',
          alignItems: 'center',
          gap: 28,
          font: `400 24px ${fonts.mono}`,
          color: c.slate300,
        }}
      >
        <span>github.com/daweezy13/Koku</span>
        <span style={{ color: c.slate500 }}>·</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          Data by <Img src={staticFile('coingecko-symbol.png')} style={{ height: 30, width: 30 }} /> Coingecko API
        </span>
        <span style={{ color: c.slate500 }}>·</span>
        <span>Built on Solana</span>
      </div>
    </AbsoluteFill>
  );
};
