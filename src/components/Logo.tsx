// Koku's mark: a K whose upper arm is a rising price line ending in a live dot.
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="logo-mark">
      <defs>
        <linearGradient id="kk-tile" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1b1f24" />
          <stop offset="1" stopColor="#0c0e11" />
        </linearGradient>
        <linearGradient id="kk-line" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#7ee2a8" />
          <stop offset="1" stopColor="#c6f57a" />
        </linearGradient>
      </defs>
      <rect x="0.5" y="0.5" width="31" height="31" rx="9" fill="url(#kk-tile)" stroke="rgba(255,255,255,0.12)" />
      <g fill="none" stroke="url(#kk-line)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10 8.5v15" />
        <path d="M10 18.5l4.2-4.2 2.6 2.4 4.9-6.2" />
        <path d="M14.6 18.2l6.4 5.3" />
      </g>
      <circle cx="22.2" cy="9.9" r="2.1" fill="#c6f57a" className="logo-dot" />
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
