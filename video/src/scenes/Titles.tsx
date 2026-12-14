import React from 'react';
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Background, Em, KokuMark, useRise } from '../components';
import { c, fonts } from '../theme';

const center: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  textAlign: 'center',
};

export const Intro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const mark = spring({ frame, fps, config: { damping: 12, stiffness: 120 } });
  const word = spring({ frame: frame - 10, fps, config: { damping: 200 }, durationInFrames: 26 });
  const tag = useRise(34);
  return (
    <AbsoluteFill style={center}>
      <Background />
      <div style={{ display: 'flex', alignItems: 'center', gap: 26 }}>
        <KokuMark size={150} style={{ transform: `scale(${mark}) rotate(${(1 - mark) * -20}deg)` }} />
        <div
          style={{
            font: `600 150px ${fonts.sans}`,
            letterSpacing: '-0.045em',
            color: c.ivory,
            opacity: word,
            transform: `translateX(${(1 - word) * -30}px)`,
            clipPath: `inset(0 ${(1 - word) * 100}% 0 0)`,
          }}
        >
          koku
        </div>
      </div>
      <div style={{ ...tag, marginTop: 34, font: `400 32px ${fonts.sans}`, color: c.slate300 }}>
        Your Solana portfolio, against gold, Bitcoin and the S&amp;P 500
      </div>
    </AbsoluteFill>
  );
};

const Word: React.FC<{ children: React.ReactNode; delay: number }> = ({ children, delay }) => {
  const s = useRise(delay, 30);
  return <span style={{ ...s, display: 'inline-block', marginRight: '0.24em' }}>{children}</span>;
};

export const Question: React.FC = () => {
  const words: React.ReactNode[] = ['Is', 'your', 'portfolio', <Em key="a" color={c.ivory}>actually</Em>, 'beating', 'the', 'market?'];
  return (
    <AbsoluteFill style={center}>
      <Background />
      <div
        style={{
          maxWidth: 1500,
          font: `400 128px/1.02 ${fonts.serif}`,
          letterSpacing: '-0.03em',
          color: c.ivory,
        }}
      >
        {words.map((w, i) => (
          <Word key={i} delay={4 + i * 5}>
            {w}
          </Word>
        ))}
      </div>
    </AbsoluteFill>
  );
};

// Smooth, made-up lines for the title card only. No numbers are shown with them.
const wave = (i: number, seed: number, wobble: number) =>
  Math.sin(i / 5 + seed) * wobble + Math.sin(i / 2.3 + seed * 2) * wobble * 0.35;

// Every line starts on the dashed $100 baseline, like the app's race chart.
const line = (seed: number, drift: number, wobble: number) => {
  const pts: string[] = [];
  for (let i = 0; i <= 60; i++) {
    const x = (i / 60) * 1400;
    const y = 300 - drift * (i / 60) * 220 - (wave(i, seed, wobble) - wave(0, seed, wobble));
    pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(' ');
};

const RACE = [
  { label: 'Your portfolio', color: c.gold400, d: line(1, 0.9, 26), width: 5 },
  { label: 'Gold', color: c.champagne, d: line(2, 0.35, 8), width: 3 },
  { label: 'Bitcoin', color: c.ember, d: line(3, 0.6, 20), width: 3 },
  { label: 'S&P 500', color: c.sky, d: line(4, 0.45, 6), width: 3 },
];

export const RaceTitle: React.FC = () => {
  const frame = useCurrentFrame();
  const head = useRise(4);
  const sub = useRise(14);
  return (
    <AbsoluteFill style={{ ...center, justifyContent: 'flex-start', paddingTop: 150 }}>
      <Background />
      <div style={{ ...head, font: `400 84px/1.05 ${fonts.serif}`, letterSpacing: '-0.025em', color: c.ivory, maxWidth: 1500 }}>
        Your balance says what you have.
        <br />
        Koku says if you’re <Em>winning</Em>.
      </div>
      <div style={{ ...sub, marginTop: 30, font: `400 30px ${fonts.sans}`, color: c.slate300 }}>
        Put $100 in your wallet, gold, Bitcoin and the S&amp;P 500, and watch the race.
      </div>
      <svg width={1400} height={420} viewBox="0 0 1400 420" style={{ marginTop: 40, overflow: 'visible' }}>
        <line x1={0} x2={1400} y1={300} y2={300} stroke="rgba(160,180,220,0.18)" strokeDasharray="6 8" />
        {RACE.map((r, i) => {
          const p = interpolate(frame, [20 + i * 6, 120 + i * 6], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          return (
            <path
              key={r.label}
              d={r.d}
              fill="none"
              stroke={r.color}
              strokeWidth={r.width}
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray="1 1"
              strokeDashoffset={1 - p}
              style={{ filter: i === 0 ? `drop-shadow(0 0 10px ${r.color})` : undefined }}
            />
          );
        })}
      </svg>
      <div style={{ display: 'flex', gap: 18, marginTop: 10 }}>
        {RACE.map((r, i) => (
          <Chip key={r.label} color={r.color} delay={40 + i * 8}>
            {r.label}
          </Chip>
        ))}
      </div>
    </AbsoluteFill>
  );
};

const Chip: React.FC<{ color: string; delay: number; children: React.ReactNode }> = ({ color, delay, children }) => {
  const s = useRise(delay, 14);
  return (
    <div
      style={{
        ...s,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '12px 22px',
        borderRadius: 999,
        border: `1px solid ${c.line2}`,
        background: c.surface,
        font: `500 24px ${fonts.sans}`,
        color: c.ivory,
      }}
    >
      <span style={{ width: 18, height: 4, borderRadius: 2, background: color }} />
      {children}
    </div>
  );
};

const Pillar: React.FC<{ title: string; body: string; delay: number; icon: React.ReactNode }> = ({
  title,
  body,
  delay,
  icon,
}) => {
  const s = useRise(delay, 30);
  return (
    <div
      style={{
        ...s,
        width: 500,
        padding: '40px 40px 44px',
        borderRadius: 24,
        border: `1px solid ${c.line2}`,
        background: 'linear-gradient(180deg, rgba(140,165,215,0.07), rgba(140,165,215,0.02))',
        textAlign: 'left',
      }}
    >
      <div style={{ height: 64, display: 'flex', alignItems: 'center' }}>{icon}</div>
      <div style={{ marginTop: 26, font: `400 44px ${fonts.serif}`, color: c.ivory, letterSpacing: '-0.02em' }}>{title}</div>
      <div style={{ marginTop: 16, font: `400 24px/1.5 ${fonts.sans}`, color: c.slate300 }}>{body}</div>
    </div>
  );
};

const SolanaGlyph: React.FC = () => (
  <svg width={64} height={56} viewBox="0 0 64 56">
    <defs>
      <linearGradient id="sol" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#9945FF" />
        <stop offset="1" stopColor="#14F195" />
      </linearGradient>
    </defs>
    {[0, 20, 40].map((y, i) => (
      <path
        key={y}
        d={i === 1 ? `M4 ${y + 2} H52 L60 ${y + 14} H12 Z` : `M12 ${y + 2} H60 L52 ${y + 14} H4 Z`}
        fill="url(#sol)"
      />
    ))}
  </svg>
);

const LockGlyph: React.FC = () => (
  <svg width={56} height={60} viewBox="0 0 56 60" fill="none" stroke={c.gold400} strokeWidth={4} strokeLinecap="round">
    <rect x={6} y={26} width={44} height={30} rx={8} />
    <path d="M16 26V18a12 12 0 0 1 24 0v8" />
    <circle cx={28} cy={41} r={3} fill={c.gold400} />
  </svg>
);

export const HowItWorks: React.FC = () => {
  const head = useRise(2);
  return (
    <AbsoluteFill style={center}>
      <Background />
      <div style={{ ...head, font: `400 84px ${fonts.serif}`, letterSpacing: '-0.025em', color: c.ivory }}>
        Built on Coingecko and Solana
      </div>
      <div style={{ display: 'flex', gap: 36, marginTop: 70 }}>
        <Pillar
          delay={12}
          title="Coingecko API"
          body="Onchain balances, trades, PnL and top traders, plus daily prices for gold, Bitcoin and the S&P 500."
          icon={<Img src={staticFile('coingecko-symbol.png')} style={{ height: 64, width: 64 }} />}
        />
        <Pillar
          delay={22}
          title="Solana"
          body="Reads any Solana wallet. Sign in with one message signature, never a transaction."
          icon={<SolanaGlyph />}
        />
        <Pillar
          delay={32}
          title="Private by default"
          body="Profiles and saved wallets stay in your browser. Share cards never show your address."
          icon={<LockGlyph />}
        />
      </div>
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
        Find out if you’re <Em>actually</Em> winning.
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
