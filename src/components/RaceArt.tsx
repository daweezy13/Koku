import { useId } from 'react';
import { BENCHMARKS, YOU_COLOR } from '../lib/benchmarks';

// Decorative only: abstract lines that echo the chart inside. No data.
export default function RaceArt() {
  const id = useId().replace(/:/g, '');
  const lines = [
    { c: BENCHMARKS[0].color, d: 'M0 230 C 120 220, 220 200, 320 190 S 520 170, 640 150' },
    { c: BENCHMARKS[1].color, d: 'M0 240 C 100 260, 200 140, 320 170 S 520 90, 640 110' },
    { c: BENCHMARKS[2].color, d: 'M0 235 C 140 225, 240 215, 360 195 S 540 175, 640 165' },
    { c: YOU_COLOR, d: 'M0 238 C 110 250, 210 160, 330 150 S 520 70, 640 40' },
  ];
  return (
    <svg className="race-art" viewBox="0 0 640 280" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}f`} x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0" />
          <stop offset="0.25" stopColor="#fff" stopOpacity="1" />
        </linearGradient>
        <mask id={`${id}m`}><rect width="640" height="280" fill={`url(#${id}f)`} /></mask>
      </defs>
      <g mask={`url(#${id}m)`}>
        {lines.map((l, i) => (
          <path key={i} d={l.d} stroke={l.c} className={i === 3 ? 'race-you' : 'race-line'} style={{ animationDelay: `${i * 0.18}s` }} />
        ))}
      </g>
    </svg>
  );
}
