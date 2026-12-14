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
import { c, fonts } from './theme';

// Native size of the screenshots in public/screens (1440 wide viewport, scrollbar cropped).
export const SHOT_W = 1405;
export const SHOT_H = 848;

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

/** A point of view on a screenshot: x, y = the screenshot pixel at the frame's centre, z = zoom (1 = whole shot). */
export type Cam = { at: number; x: number; y: number; z: number };

const ease = Easing.inOut(Easing.cubic);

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

/** A box drawn over the screenshot, in screenshot pixels, that glows in at `from`. */
export type Highlight = { x: number; y: number; w: number; h: number; from: number; to?: number };

export const BrowserFrame: React.FC<{
  src: string;
  cams: Cam[];
  highlights?: Highlight[];
  width: number;
  left: number;
  top: number;
}> = ({ src, cams, highlights = [], width, left, top }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const height = Math.round((width * SHOT_H) / SHOT_W);
  const bar = 44;

  const enter = spring({ frame, fps, config: { damping: 200 }, durationInFrames: 28 });
  const cam = camAt(frame, cams);
  const s = (width / SHOT_W) * cam.z;
  const imgW = SHOT_W * s;
  const imgH = SHOT_H * s;
  const tx = Math.min(0, Math.max(width - imgW, width / 2 - cam.x * s));
  const ty = Math.min(0, Math.max(height - imgH, height / 2 - cam.y * s));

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
      <div style={{ position: 'relative', width, height, overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: tx, top: ty, width: imgW, height: imgH }}>
          <Img src={staticFile(`screens/${src}`)} style={{ width: imgW, height: imgH, display: 'block' }} />
          {highlights.map((h, i) => {
            const on = interpolate(frame, [h.from, h.from + 14], [0, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            });
            const off = h.to === undefined ? 1 : interpolate(frame, [h.to, h.to + 12], [1, 0], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            });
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
        </div>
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

export const Caption: React.FC<{
  eyebrow: string;
  title: React.ReactNode;
  body: React.ReactNode;
  left: number;
  width: number;
}> = ({ eyebrow, title, body, left, width }) => {
  const a = useRise(6);
  const b = useRise(12);
  const d = useRise(22);
  return (
    <div
      style={{
        position: 'absolute',
        left,
        width,
        top: 0,
        bottom: 0,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          ...a,
          font: `500 18px ${fonts.mono}`,
          letterSpacing: '0.16em',
          textTransform: 'uppercase',
          color: c.gold400,
          marginBottom: 26,
          display: 'flex',
          alignItems: 'center',
          gap: 12,
        }}
      >
        <span style={{ width: 9, height: 9, borderRadius: 5, background: c.gold400, boxShadow: `0 0 12px ${c.gold400}` }} />
        {eyebrow}
      </div>
      <div
        style={{
          ...b,
          font: `400 62px/1.04 ${fonts.serif}`,
          letterSpacing: '-0.025em',
          color: c.ivory,
        }}
      >
        {title}
      </div>
      <div style={{ ...d, marginTop: 28, font: `400 25px/1.5 ${fonts.sans}`, color: c.slate300 }}>{body}</div>
    </div>
  );
};

const TABS = ['Overview', 'Holdings', 'Benchmarks', 'Exits', 'Leaderboard'];

/** The app's five tabs along the bottom, with the current one lit. */
export const ChapterBar: React.FC<{ active: string | null }> = ({ active }) => {
  const style = useRise(10, 12);
  return (
    <div
      style={{
        ...style,
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 46,
        display: 'flex',
        justifyContent: 'center',
        gap: 44,
        font: `500 16px ${fonts.mono}`,
        letterSpacing: '0.12em',
        textTransform: 'uppercase',
      }}
    >
      {TABS.map((t) => {
        const on = t === active;
        return (
          <div key={t} style={{ color: on ? c.gold400 : c.slate500, opacity: on ? 1 : 0.6, position: 'relative' }}>
            {t}
            <div
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: -10,
                height: 2,
                borderRadius: 1,
                background: on ? c.gold400 : 'transparent',
              }}
            />
          </div>
        );
      })}
    </div>
  );
};

/** One screen of the app: caption on the left, the live screenshot in a browser frame on the right. */
export const ScreenScene: React.FC<{
  src: string;
  cams: Cam[];
  highlights?: Highlight[];
  eyebrow: string;
  title: React.ReactNode;
  body: React.ReactNode;
  tab: string | null;
}> = ({ src, cams, highlights, eyebrow, title, body, tab }) => {
  const frameWidth = 1160;
  const frameLeft = 1920 - 96 - frameWidth;
  const frameH = Math.round((frameWidth * SHOT_H) / SHOT_W) + 44;
  return (
    <AbsoluteFill>
      <Background />
      <Caption eyebrow={eyebrow} title={title} body={body} left={100} width={490} />
      <BrowserFrame
        src={src}
        cams={cams}
        highlights={highlights}
        width={frameWidth}
        left={frameLeft}
        top={Math.round((1080 - frameH) / 2) - 24}
      />
      <ChapterBar active={tab} />
    </AbsoluteFill>
  );
};

export const Em: React.FC<{ children: React.ReactNode; color?: string }> = ({ children, color = c.gold300 }) => (
  <em style={{ fontStyle: 'italic', color }}>{children}</em>
);
