import { useState, type FormEvent } from 'react';
import { connectWallet, isSolanaAddress } from '../lib/wallet';
import { BENCHMARKS, YOU_COLOR } from '../lib/benchmarks';

// A busy public trading wallet, so the demo shows every feature. Override with VITE_DEMO_ADDRESS.
const DEMO = (import.meta.env.VITE_DEMO_ADDRESS as string | undefined)?.trim() || 'FHpcNSe6tb2n15bAdq4BkeYWGyZKFD7yLYrH92ng7wCT';

export default function Landing({ onAddress }: { onAddress: (a: string) => void }) {
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);

  const connect = async () => {
    setError(null);
    setConnecting(true);
    try {
      onAddress(await connectWallet());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not connect the wallet.');
    } finally {
      setConnecting(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const a = input.trim();
    if (!isSolanaAddress(a)) { setError('That doesn’t look like a Solana address.'); return; }
    onAddress(a);
  };

  return (
    <div className="landing">
      <section className="hero">
        <div className="sky" aria-hidden="true"><i className="stars" /><i className="horizon" /></div>
        <div className="hero-copy">
          <p className="kicker"><span className="kicker-dot" />Built on Solana · Data by Coingecko API</p>
          <h1 className="display">
            Is your portfolio <em>actually</em> beating gold?
          </h1>
          <p className="lede">
            Koku replays what you hold today against gold, Bitcoin and the S&amp;P 500, reviews every exit you made,
            and ranks you against each coin’s best traders. Read-only, no sign-up.
          </p>

          <form className="address-form" onSubmit={submit}>
            <input
              value={input}
              onChange={(e) => { setInput(e.target.value); setError(null); }}
              placeholder="Paste any Solana address"
              spellCheck={false}
              autoComplete="off"
              aria-label="Solana address"
            />
            <button className="btn btn-primary" type="submit">Measure</button>
            {DEMO && <button className="btn btn-ghost" type="button" onClick={() => onAddress(DEMO)}>Launch demo</button>}
          </form>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="link-btn" onClick={connect} disabled={connecting}>
            <PhantomGlyph /> {connecting ? 'Connecting…' : 'Or connect Phantom'}
          </button>
        </div>

        <figure className="preview" aria-label="Example of the Koku overview">
          <div className="preview-top">
            <span className="eyebrow">Example portfolio</span>
            <span className="preview-pill">90D</span>
          </div>
          <div className="preview-value">$12,480<small>+18.4%</small></div>
          <RaceArt />
          <div className="preview-chips">
            {BENCHMARKS.map((b, i) => (
              <span key={b.id} style={{ ['--accent' as string]: b.color }}>
                <i />vs {b.label} <b className={i === 1 ? 'down' : 'up'}>{i === 1 ? '−3.1' : i === 0 ? '+9.7' : '+11.2'}</b>
              </span>
            ))}
          </div>
        </figure>
      </section>

      <section className="how">
        <p className="eyebrow">How it works</p>
        <ol className="steps">
          <li><span>01</span><b>Bring a wallet</b><p>Paste any Solana address or connect Phantom. Koku only reads; it never asks you to sign.</p></li>
          <li><span>02</span><b>Koku replays it</b><p>Your holdings, swaps and PnL come from Coingecko, priced day by day against three benchmarks.</p></li>
          <li><span>03</span><b>Explore five views</b><p>Start at the overview, then follow the guide through each tab. Keys 1 to 5 jump between them.</p></li>
        </ol>
      </section>

      <section className="features">
        <h2 className="section-title">Everything a portfolio tracker shows, <em>and what it doesn’t</em></h2>
        <div className="feature-grid">
          {FEATURES.map((f, i) => (
            <div key={f.title} className="feature" style={{ animationDelay: `${i * 60}ms` }}>
              <span className="feature-n">{String(i + 1).padStart(2, '0')}</span>
              <b>{f.title}</b>
              <p>{f.text}</p>
            </div>
          ))}
        </div>
        {DEMO && (
          <div className="features-cta">
            <button className="btn btn-primary" onClick={() => onAddress(DEMO)}>Launch the demo</button>
          </div>
        )}
      </section>
    </div>
  );
}

const FEATURES = [
  { title: 'Overview', text: 'Portfolio value, a plain-English verdict, and a scorecard you can post on X.' },
  { title: 'Benchmarks', text: 'What $100 became next to PAXG gold, Bitcoin and SPYx, with volatility, drawdown and Sharpe side by side.' },
  { title: 'Exits', text: 'Every coin you sold in six months, priced today and at its later high, plus exit-ladder what-ifs.' },
  { title: 'Leaderboard', text: 'Your realized profit and entry price ranked against each coin’s 50 most profitable traders.' },
  { title: 'Holdings', text: 'What you hold now and Coingecko’s read of realized and unrealized PnL.' },
];

// Decorative only: abstract lines that echo the chart inside. No data.
function RaceArt() {
  const lines = [
    { c: BENCHMARKS[0].color, d: 'M0 230 C 120 220, 220 200, 320 190 S 520 170, 640 150' },
    { c: BENCHMARKS[1].color, d: 'M0 240 C 100 260, 200 140, 320 170 S 520 90, 640 110' },
    { c: BENCHMARKS[2].color, d: 'M0 235 C 140 225, 240 215, 360 195 S 540 175, 640 165' },
    { c: YOU_COLOR, d: 'M0 238 C 110 250, 210 160, 330 150 S 520 70, 640 40' },
  ];
  return (
    <svg className="race-art" viewBox="0 0 640 280" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id="fade" x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0" />
          <stop offset="0.25" stopColor="#fff" stopOpacity="1" />
        </linearGradient>
        <mask id="m"><rect width="640" height="280" fill="url(#fade)" /></mask>
      </defs>
      <g mask="url(#m)">
        {lines.map((l, i) => (
          <path key={i} d={l.d} stroke={l.c} className={i === 3 ? 'race-you' : 'race-line'} style={{ animationDelay: `${i * 0.18}s` }} />
        ))}
      </g>
    </svg>
  );
}

function PhantomGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M12 2C6.5 2 3 6.6 3 12.2V20c0 .9 1 1.4 1.7.8l1.6-1.3c.4-.3.9-.3 1.3 0l1.7 1.4c.4.3.9.3 1.3 0l1.7-1.4c.4-.3.9-.3 1.3 0l1.7 1.4c.4.3.9.3 1.3 0l1.6-1.3c.4-.3.9-.3 1.3 0l.5.4c.7.6 1.7.1 1.7-.8v-7C21 6.6 17.5 2 12 2Zm-3 10.5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm6 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z" />
    </svg>
  );
}
