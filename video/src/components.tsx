import React from 'react';
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { c, fonts, VH, VW } from './theme';

export const Background: React.FC<{ glow?: number }> = ({ glow = 1 }) => {
  const frame = useCurrentFrame();
  const drift = Math.sin(frame / 90) * 4;
  return (
    <AbsoluteFill style={{ backgroundColor: c.ink950 }}>
      <AbsoluteFill
        style={{
          opacity: glow,
          background: `radial-gradient(60% 55% at ${18 + drift}% 12%, rgba(255,197,61,0.10), transparent 70%),
            radial-gradient(50% 50% at ${88 - drift}% 85%, rgba(127,168,255,0.07), transparent 70%)`,
        }}
      />
      <AbsoluteFill
        style={{
          backgroundImage:
            'linear-gradient(rgba(160,180,220,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(160,180,220,0.035) 1px, transparent 1px)',
          backgroundSize: '64px 64px',
          maskImage: 'radial-gradient(70% 70% at 50% 50%, black, transparent)',
          WebkitMaskImage: 'radial-gradient(70% 70% at 50% 50%, black, transparent)',
        }}
      />
    </AbsoluteFill>
  );
};

export const KokuMark: React.FC<{ size: number; style?: React.CSSProperties }> = ({ size, style }) => (
  <Img src={staticFile('koku-mark.svg')} style={{ width: size, height: size, ...style }} />
);

export type Rect = { x: number; y: number; w: number; h: number };

/** A point of view on a page capture: x, y = the page pixel at the frame's centre, z = zoom (1 = the whole viewport width). */
export type Cam = { at: number; x: number; y: number; z: number };

const ease = Easing.inOut(Easing.cubic);
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;

const camAt = (frame: number, cams: Cam[]) => {
  if (frame <= cams[0].at) return cams[0];
  for (let i = 0; i < cams.length - 1; i++) {
    const a = cams[i];
    const b = cams[i + 1];
    if (frame <= b.at) {
      const t = ease((frame - a.at) / (b.at - a.at));
      return { at: frame, x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t };
    }
  }
  return cams[cams.length - 1];
};

/** A page capture that fades in at `at`. w and h are its size in CSS pixels. */
export type Shot = { src: string; w: number; h: number; at: number };

/** A box drawn over the page, in page pixels, that glows in at `from`. */
export type Highlight = Rect & { from: number; to?: number };

/** Where the pointer is at frame `at`, in page pixels. It glides there over the frames before. */
export type CursorPoint = { at: number; x: number; y: number; click?: boolean };

const GLIDE = 22;

const cursorAt = (frame: number, pts: CursorPoint[]) => {
  const start = { x: pts[0].x + 260, y: pts[0].y + 170 };
  let pos = start;
  for (const p of pts) {
    if (frame >= p.at) {
      pos = p;
      continue;
    }
    if (frame > p.at - GLIDE) {
      const t = ease((frame - (p.at - GLIDE)) / GLIDE);
      return { x: pos.x + (p.x - pos.x) * t, y: pos.y + (p.y - pos.y) * t };
    }
    break;
  }
  return { x: pos.x, y: pos.y };
};

const Cursor: React.FC<{ pts: CursorPoint[]; s: number }> = ({ pts, s }) => {
  const frame = useCurrentFrame();
  const { x, y } = cursorAt(frame, pts);
  const opacity = interpolate(frame, [pts[0].at - GLIDE, pts[0].at - GLIDE + 8], [0, 1], clamp);
  return (
    <>
      {pts.filter((p) => p.click).map((p) => {
        const t = interpolate(frame, [p.at, p.at + 16], [0, 1], clamp);
        if (frame < p.at || t >= 1) return null;
        const r = 10 + t * 34;
        return (
          <div
            key={p.at}
            style={{
              position: 'absolute',
              left: p.x * s - r,
              top: p.y * s - r,
              width: r * 2,
              height: r * 2,
              borderRadius: r,
              border: `3px solid rgba(255,197,61,${1 - t})`,
              background: `rgba(255,197,61,${0.25 * (1 - t)})`,
            }}
          />
        );
      })}
      <svg
        width={34}
        height={34}
        viewBox="0 0 24 24"
        style={{ position: 'absolute', left: x * s - 5, top: y * s - 3, opacity, filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.6))' }}
      >
        <path d="M5 3l14 8.2-6.3 1.4L9.6 19z" fill="#fff" stroke="#0b1220" strokeWidth={1.4} strokeLinejoin="round" />
      </svg>
    </>
  );
};

export const BrowserFrame: React.FC<{
  shots: Shot[];
  cams: Cam[];
  highlights?: Highlight[];
  cursor?: CursorPoint[];
  width: number;
  left: number;
  top: number;
}> = ({ shots, cams, highlights = [], cursor = [], width, left, top }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const height = Math.round((width * VH) / VW);
  const bar = 44;

  const enter = spring({ frame, fps, config: { damping: 200 }, durationInFrames: 28 });
  const cam = camAt(frame, cams);
  const s = (width / VW) * cam.z;
  const current = [...shots].reverse().find((sh) => frame >= sh.at) ?? shots[0];
  const tx = Math.min(0, Math.max(width - current.w * s, width / 2 - cam.x * s));
  const ty = Math.min(0, Math.max(height - current.h * s, height / 2 - cam.y * s));

  return (
    <div
      style={{
        position: 'absolute',
        left,
        top,
        width,
        height: height + bar,
        borderRadius: 18,
        overflow: 'hidden',
        background: c.ink900,
        border: `1px solid ${c.line2}`,
        boxShadow: '0 40px 120px -30px rgba(0,0,0,0.85), 0 0 0 1px rgba(255,197,61,0.04), 0 0 90px -40px rgba(255,197,61,0.35)',
        opacity: enter,
        transform: `translateY(${(1 - enter) * 40}px) scale(${0.97 + enter * 0.03})`,
      }}
    >
      <div
        style={{
          height: bar,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '0 18px',
          borderBottom: `1px solid ${c.line}`,
          background: c.ink800,
        }}
      >
        {['#ff5f57', '#febc2e', '#28c840'].map((col) => (
          <div key={col} style={{ width: 12, height: 12, borderRadius: 6, background: col, opacity: 0.75 }} />
        ))}
        <div
          style={{
            margin: '0 auto',
            padding: '6px 18px',
            borderRadius: 999,
            background: 'rgba(160,180,220,0.07)',
            color: c.slate300,
            font: `400 15px ${fonts.mono}`,
            transform: 'translateX(-30px)',
          }}
        >
          koku-app.vercel.app
        </div>
      </div>
      <div style={{ position: 'relative', width, height, overflow: 'hidden', background: c.ink950 }}>
        <div style={{ position: 'absolute', left: tx, top: ty }}>
          {shots.map((sh, i) => (
            <Img
              key={sh.src + sh.at}
              src={staticFile(`screens/${sh.src}`)}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: sh.w * s,
                height: sh.h * s,
                maxWidth: 'none',
                opacity: i === 0 ? 1 : interpolate(frame, [sh.at, sh.at + 6], [0, 1], clamp),
              }}
            />
          ))}
          {highlights.map((h, i) => {
            const on = interpolate(frame, [h.from, h.from + 14], [0, 1], clamp);
            const off = h.to === undefined ? 1 : interpolate(frame, [h.to, h.to + 12], [1, 0], clamp);
            const pulse = 0.6 + 0.4 * Math.sin((frame - h.from) / 7);
            return (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  left: h.x * s - 8,
                  top: h.y * s - 8,
                  width: h.w * s + 16,
                  height: h.h * s + 16,
                  borderRadius: 14,
                  border: `2px solid rgba(255,197,61,${0.9 * on * off})`,
                  boxShadow: `0 0 ${24 + pulse * 18}px rgba(255,197,61,${0.35 * on * off})`,
                  transform: `scale(${1.04 - on * 0.04})`,
                }}
              />
            );
          })}
          {cursor.length > 0 && <Cursor pts={cursor} s={s} />}
        </div>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            opacity: Math.min(1, (cam.z - 1) * 4),
            boxShadow: `inset 0 0 46px 26px ${c.ink950}`,
          }}
        />
      </div>
    </div>
  );
};

/** Fade and rise in from `delay` frames. */
export const useRise = (delay: number, distance = 24) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: frame - delay, fps, config: { damping: 200 }, durationInFrames: 24 });
  return { opacity: p, transform: `translateY(${(1 - p) * distance}px)` } as React.CSSProperties;
};

/** One claim, shown large from `from` until the next one starts, with an optional line under it. */
export type Line = { head: React.ReactNode; sub?: string; from: number; to: number };

/** Which data call is behind what is on screen. */
export type Endpoint = { source: 'coingecko' | 'solana'; call: string };

export const EndpointChip: React.FC<{ endpoint: Endpoint; note?: string; style?: React.CSSProperties }> = ({ endpoint, note, style }) => {
  const rise = useRise(16, 14);
  const cg = endpoint.source === 'coingecko';
  return (
    <div
      style={{
        ...rise,
        display: 'inline-flex',
        flexDirection: 'column',
        gap: 10,
        padding: '16px 20px',
        borderRadius: 16,
        border: `1px solid ${c.line2}`,
        background: c.surface,
        ...style,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, font: `500 17px ${fonts.sans}`, color: c.slate300 }}>
        {cg ? (
          <Img src={staticFile('coingecko-symbol.png')} style={{ width: 22, height: 22 }} />
        ) : (
          <span style={{ width: 10, height: 10, borderRadius: 5, background: '#14F195' }} />
        )}
        {cg ? 'Coingecko API' : 'Solana'}
        {note && <span style={{ color: c.slate500 }}>· {note}</span>}
      </div>
      <div style={{ font: `400 16px/1.35 ${fonts.mono}`, color: c.ivory, overflowWrap: 'anywhere' }}>{endpoint.call}</div>
    </div>
  );
};

export const Caption: React.FC<{
  eyebrow: string;
  lines: Line[];
  endpoint?: Endpoint;
  left: number;
  width: number;
}> = ({ eyebrow, lines, endpoint, left, width }) => {
  const frame = useCurrentFrame();
  const a = useRise(6);
  return (
    <div style={{ position: 'absolute', left, width, top: 150, bottom: 110 }}>
      <div
        style={{
          ...a,
          font: `500 18px ${fonts.mono}`,
          letterSpacing: '0.16em',
          textTransform: 'uppercase',
          color: c.gold400,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <span style={{ width: 9, height: 9, borderRadius: 5, background: c.gold400, boxShadow: `0 0 12px ${c.gold400}` }} />
        {eyebrow}
      </div>
      {lines.map((l, i) => {
        const on = interpolate(frame, [l.from, l.from + 12], [0, 1], clamp);
        const off = i === lines.length - 1 ? 1 : interpolate(frame, [l.to - 8, l.to], [1, 0], clamp);
        return (
          <div key={i} style={{ position: 'absolute', left: 0, right: 0, top: 62, opacity: on * off, transform: `translateY(${(1 - on) * 18}px)` }}>
            <div style={{ font: `400 64px/1.05 ${fonts.serif}`, letterSpacing: '-0.025em', color: c.ivory }}>{l.head}</div>
            {l.sub && <div style={{ marginTop: 26, font: `400 28px/1.42 ${fonts.sans}`, color: c.slate300 }}>{l.sub}</div>}
          </div>
        );
      })}
      {endpoint && <EndpointChip endpoint={endpoint} style={{ position: 'absolute', left: 0, bottom: 0, maxWidth: width }} />}
    </div>
  );
};

/** One screen of the app: the claim on the left, the live capture in a browser frame on the right as its proof. */
export const ScreenScene: React.FC<{
  shots: Shot[];
  cams: Cam[];
  highlights?: Highlight[];
  cursor?: CursorPoint[];
  eyebrow: string;
  lines: Line[];
  endpoint?: Endpoint;
}> = ({ shots, cams, highlights, cursor, eyebrow, lines, endpoint }) => {
  const frameWidth = 1260;
  const frameLeft = 1920 - 60 - frameWidth;
  const frameH = Math.round((frameWidth * VH) / VW) + 44;
  return (
    <AbsoluteFill>
      <Background />
      <Caption eyebrow={eyebrow} lines={lines} endpoint={endpoint} left={84} width={460} />
      <BrowserFrame
        shots={shots}
        cams={cams}
        highlights={highlights}
        cursor={cursor}
        width={frameWidth}
        left={frameLeft}
        top={Math.round((1080 - frameH) / 2)}
      />
    </AbsoluteFill>
  );
};

export const Em: React.FC<{ children: React.ReactNode; color?: string }> = ({ children, color = c.gold300 }) => (
  <em style={{ fontStyle: 'italic', color }}>{children}</em>
);
