import { DEMO_ADDRESS } from '../lib/wallet';
import { PhantomGlyph } from './icons';
import HeroRace from './HeroRace';
import type { Profile } from '../lib/profile';
import { CoingeckoCredit } from './CoingeckoCredit';

const DEMO = DEMO_ADDRESS;

interface Props {
  onOpen: (address: string) => void;
  onDemo: () => void;
  onSignIn: () => void;
  busy: boolean;
  onTour: () => void;
  profile: Profile | null;
}

export default function Landing({ onOpen, onDemo, onSignIn, busy, onTour, profile }: Props) {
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
                    <button key={w.address} className="wallet-chip" onClick={() => onOpen(w.address)}><i />{w.label}</button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p className="kicker"><span className="kicker-dot" />Built on Solana · <CoingeckoCredit inline /></p>
          )}
          <h1 className="display">
            Is your portfolio <em>actually</em> beating the market?
          </h1>
          <p className="lede">
            Koku measures your portfolio against gold, Bitcoin and the S&amp;P 500, reviews every coin you sold,
            and ranks you against each coin’s top traders. Sign in with your wallet, or try the demo first.
          </p>

          <div className="hero-actions">
            <button className="btn btn-primary lg" onClick={onSignIn} disabled={busy}>
              <PhantomGlyph /> {busy ? 'Confirm in your wallet…' : 'Sign in with your wallet'}
            </button>
            {DEMO && <button className="btn btn-ghost lg" onClick={onDemo}>Try the demo wallet</button>}
          </div>
          <p className="hero-note">One free signature proves the wallet is yours. Koku never asks for a transaction and can’t move funds.</p>
          <div className="hero-links">
            <button className="tour-pill" onClick={onTour}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M10 8.5l5.5 3.5-5.5 3.5z" fill="currentColor" stroke="none" /></svg>
              Take the 30-second tour
            </button>
          </div>
        </div>

        <HeroRace />
      </section>
      <section className="how">
        <p className="eyebrow">How it works</p>
        <ol className="steps">
          <li><span>01</span><b>Sign in with your wallet</b><p>One free signature proves the wallet is yours. No transaction, no email, no password.</p></li>
          <li><span>02</span><b>Koku analyzes it</b><p>Koku pulls your holdings, trades and PnL from Coingecko and compares your portfolio with three benchmarks.</p></li>
          <li><span>03</span><b>Explore five views</b><p>Start with the overview, then work through each tab.<span className="kbd-hint"> Press 1 to 5 to switch between them.</span></p></li>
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
            <button className="btn btn-primary" onClick={onSignIn} disabled={busy}>Sign in with your wallet</button>
            <button className="btn btn-ghost" onClick={onDemo}>Try the demo wallet</button>
          </div>
        )}
      </section>
    </div>
  );
}

const FEATURES = [
  { title: 'Overview', text: 'Your portfolio value, a clear verdict on performance, and a scorecard to share.' },
  { title: 'Holdings', text: 'Everything you hold by token or coin type, with your entry price and realized and unrealized PnL.' },
  { title: 'Benchmarks', text: '$100 in your portfolio against gold, Bitcoin and the S&P 500, with volatility, drawdown and Sharpe side by side.' },
  { title: 'Exits', text: 'Every coin you sold in the last six months, valued today and at its later peak, plus how an exit plan would have done.' },
  { title: 'Leaderboard', text: 'Your realized profit and entry price ranked against each coin’s 50 most profitable traders.' },
];
