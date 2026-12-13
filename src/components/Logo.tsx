import { BRAND } from '../lib/brand';

// Koku's mark: three gold bars rising to a price line that ends in a live dot.
// The bars taper at both ends so the whole mark reads as a grain of rice.
const BARS: [x: number, top: number, bottom: number][] = [[8, 44, 55], [20, 31, 55], [32, 22, 50]];
const W = 7;
const D = 4;

export function MarkShapes({ id = 'kk' }: { id?: string }) {
  return (
    <>
      <defs>
        <linearGradient id={`${id}-f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={BRAND.gold400} />
          <stop offset="1" stopColor={BRAND.gold500} />
        </linearGradient>
        <linearGradient id={`${id}-s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#E8950A" />
          <stop offset="1" stopColor={BRAND.gold600} />
        </linearGradient>
      </defs>
      {BARS.map(([x, t, b], i) => (
        <g key={i} className="mark-bar" style={{ animationDelay: `${i * 70}ms` }}>
          <path d={`M${x} ${t}h${W}v${b - t}h-${W}z`} fill={`url(#${id}-f)`} />
          <path d={`M${x + W} ${t}v${b - t}h-${W}z`} fill="#000" opacity="0.1" />
          <path d={`M${x} ${t}l${D} -${D}h${W}l-${D} ${D}z`} fill={BRAND.gold300} />
          <path d={`M${x + W} ${t}l${D} -${D}v${b - t}l-${D} ${D}z`} fill={`url(#${id}-s)`} />
        </g>
      ))}
      <g className="mark-bar" style={{ animationDelay: '210ms' }}>
        <path d="M45 44V19L51 12V32z" fill={`url(#${id}-f)`} />
        <path d="M51 32V12L45 44z" fill="#000" opacity="0.1" />
      </g>
      <circle cx="52.6" cy="9.4" r="2.4" fill={BRAND.gold400} className="logo-dot" />
    </>
  );
}

export function LogoMark({ size = 30, tile = false }: { size?: number; tile?: boolean }) {
  return (
    <svg width={size} height={size} viewBox={tile ? '0 0 64 64' : '5 5 54 54'} aria-hidden="true" className="logo-mark">
      {tile && <rect width="64" height="64" rx="14" fill={BRAND.ink900} />}
      <MarkShapes />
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
