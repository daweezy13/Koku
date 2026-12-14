import React from 'react';
import capture from './capture.json';
import { Cam, CursorPoint, Endpoint, Highlight, Line, Rect, ScreenScene, Shot } from './components';
import { VH, VW } from './theme';

type Capture = { w: number; h: number; rects: Record<string, Rect> };
const SHOTS = capture.shots as unknown as Record<string, Capture>;

/** The box of a named element in a capture, in page pixels (see scripts/capture.mjs). */
export const box = (shot: string, key: string): Rect => {
  const r = SHOTS[shot]?.rects[key];
  if (!r) throw new Error(`No "${key}" in capture "${shot}". Run npm run capture.`);
  return r;
};

export const union = (...rs: Rect[]): Rect => {
  const x = Math.min(...rs.map((r) => r.x));
  const y = Math.min(...rs.map((r) => r.y));
  return { x, y, w: Math.max(...rs.map((r) => r.x + r.w)) - x, h: Math.max(...rs.map((r) => r.y + r.h)) - y };
};

const TABS = ['Overview', 'Holdings', 'Benchmarks', 'Exits', 'Leaderboard'];

/** The first screen of a page, unzoomed. */
export const TOP: Rect = { x: 0, y: 0, w: VW, h: VH };

/** A click or hover the pointer makes during a beat. */
export type Action = {
  on: Rect;
  /** How far into the beat it happens, 0 to 1. */
  t: number;
  /** The capture to show once it has happened. */
  shot?: string;
  /** A hover: the pointer moves there without the click ripple. */
  hover?: boolean;
};

/**
 * One claim and what the screen does to prove it.
 * The camera settles on `focus` at the start of the beat and holds there until the next one.
 */
export type Beat = {
  head: React.ReactNode;
  sub?: string;
  /** How long the beat holds, in seconds. */
  secs: number;
  focus?: Rect;
  maxZoom?: number;
  mark?: Rect;
  actions?: Action[];
};

export type WalkScene = {
  id: string;
  eyebrow: string;
  /** The app tab on screen, if any: numbers the eyebrow. */
  tab?: string;
  shot: string;
  endpoint?: Endpoint;
  beats: Beat[];
};

const FPS = 30;
const MOVE = 28;
const LEAD = 8;

const camFor = (r: Rect, maxZoom: number) => {
  const pad = 36;
  const z = Math.max(1, Math.min(maxZoom, VW / (r.w + pad * 2), VH / (r.h + pad * 2)));
  return { x: r.x + r.w / 2, y: r.y + r.h / 2, z };
};

export const sceneFrames = (scene: WalkScene) => Math.round(scene.beats.reduce((n, b) => n + b.secs, 0) * FPS);

export const Walkthrough: React.FC<{ scene: WalkScene }> = ({ scene }) => {
  const { tab, eyebrow, shot, beats, endpoint } = scene;
  const n = tab ? TABS.indexOf(tab) + 1 : 0;
  const asShot = (name: string, at: number): Shot => {
    const s = SHOTS[name];
    if (!s) throw new Error(`No capture "${name}". Run npm run capture.`);
    return { src: `${name}.jpg`, w: s.w, h: s.h, at };
  };

  const lines: Line[] = [];
  const cams: Cam[] = [];
  const shots: Shot[] = [asShot(shot, 0)];
  const highlights: Highlight[] = [];
  const cursor: CursorPoint[] = [];
  let view = camFor(beats[0].focus ?? TOP, beats[0].maxZoom ?? 1.9);
  cams.push({ at: 0, ...view });

  let clock = 0;
  beats.forEach((b, i) => {
    const from = i === 0 ? LEAD : Math.round(clock * FPS);
    clock += b.secs;
    const to = Math.round(clock * FPS);
    lines.push({ head: b.head, sub: b.sub, from, to });
    if (b.focus && i > 0) {
      cams.push({ at: from, ...view });
      view = camFor(b.focus, b.maxZoom ?? 1.9);
      cams.push({ at: from + MOVE, ...view });
    }
    let settled = from + (i > 0 && b.focus ? MOVE : 0);
    for (const a of b.actions ?? []) {
      const at = Math.round(from + (to - from) * a.t);
      cursor.push({ at, x: a.on.x + a.on.w / 2, y: a.on.y + a.on.h / 2, click: !a.hover });
      if (a.shot) shots.push(asShot(a.shot, at + 3));
      if (!a.hover) settled = Math.max(settled, at + 10);
    }
    if (b.mark) highlights.push({ ...b.mark, from: settled, to: i === beats.length - 1 ? undefined : to - 6 });
  });

  return (
    <ScreenScene
      eyebrow={n ? `0${n} / 0${TABS.length} · ${eyebrow}` : eyebrow}
      lines={lines}
      endpoint={endpoint}
      shots={shots}
      cams={cams}
      highlights={highlights}
      cursor={cursor}
    />
  );
};
