import { useId } from 'react';
import { BRAND } from '../lib/brand';

// Koku's mark: a rising bar chart cut into the shape of a grain of rice
// (a koku was a measure of rice). Drawn in a 64 x 64 box.
export const GRAIN = 'M-30 0C-30-12-15-15 0-15C15-15 26.4-5.25 30 0C26.4 5.25 15 15 0 15C-15 15-30 12-30 0Z';
export const GRAIN_TRANSFORM = 'translate(33.63 30.56) rotate(-48)';
export const BAR_X = [9.65, 21.43, 33.2, 44.97];
export const BAR_W = 9.37;
// Just past the grain's top tip, along its long axis.
export const DOT: [number, number] = [56.5, 5.2];

export function MarkShapes() {
  const id = useId().replace(/:/g, '');
  return (
    <>
      <defs>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={BRAND.gold300} />
          <stop offset="1" stopColor={BRAND.gold500} />
        </linearGradient>
        <clipPath id={`${id}c`}>
          <path transform={GRAIN_TRANSFORM} d={GRAIN} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}c)`}>
        {BAR_X.map((x, i) => (
          <g key={x} className="mark-bar" style={{ animationDelay: `${i * 70}ms` }}>
            <rect x={x} y="7" width={BAR_W} height="50" fill={`url(#${id}f)`} />
            <path d={`M${x + BAR_W} 7V57H${(x + BAR_W * 0.45).toFixed(2)}Z`} fill={BRAND.gold600} opacity="0.3" />
          </g>
        ))}
      </g>
      {/* The live dot at the grain's tip: it pulses, and blinks on hover. */}
      <circle cx={DOT[0]} cy={DOT[1]} r="2.4" fill={BRAND.gold400} className="logo-dot" />
    </>
  );
}

export function LogoMark({ size = 30, tile = false }: { size?: number; tile?: boolean }) {
  return (
    <svg width={size} height={size} viewBox={tile ? '0 0 64 64' : '5.5 2.5 55 55'} aria-hidden="true" className="logo-mark">
      {tile && <rect width="64" height="64" rx="14" fill={BRAND.ink900} />}
      {tile ? <g transform="translate(32 32) scale(0.8) translate(-32 -32)"><MarkShapes /></g> : <MarkShapes />}
    </svg>
  );
}

export function Logo() {
  return (
    <span className="logo">
      <LogoMark />
      <span className="logo-word">koku</span>
    </span>
  );
}
