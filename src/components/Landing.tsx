import { useState, type FormEvent } from 'react';
import { connectWallet, DEMO_ADDRESS, isSolanaAddress } from '../lib/wallet';
import { PhantomGlyph } from './icons';
import { BENCHMARKS } from '../lib/benchmarks';
import RaceArt from './RaceArt';
import type { Profile } from '../lib/profile';

const DEMO = DEMO_ADDRESS;

export default function Landing({ onAddress, onTour, profile }: { onAddress: (a: string) => void; onTour: () => void; profile: Profile | null }) {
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
          {profile ? (
            <div className="welcome">
              <p className="kicker"><span className="kicker-dot" />Welcome back, {profile.name}</p>
              {profile.wallets.length > 0 && (
                <div className="wallet-chips">
                  {profile.wallets.map((w) => (
                    <button key={w.address} className="wallet-chip" onClick={() => onAddress(w.address)}><i />{w.label}</button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p className="kicker"><span className="kicker-dot" />Built on Solana · Data by Coingecko API</p>
          )}
          <h1 className="display">
            Is your portfolio <em>actually</em> beating the market?
          </h1>
          <p className="lede">
            Koku replays what you hold today against gold, Bitcoin and the S&amp;P 500, reviews every exit you made,
            and ranks you against each coin’s best traders. Read-only, no sign-up needed.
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
          <div className="hero-links">
            <button className="link-btn" onClick={connect} disabled={connecting}>
              <PhantomGlyph /> {connecting ? 'Connecting…' : 'Or connect Phantom'}
            </button>
            <span className="hero-links-sep" aria-hidden="true" />
            <button className="link-btn" onClick={onTour}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M10 8.5l5.5 3.5-5.5 3.5z" fill="currentColor" stroke="none" /></svg>
              Take the 30-second tour
            </button>
          </div>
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
            <button className="btn btn-ghost" onClick={onTour}>Take the tour</button>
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
