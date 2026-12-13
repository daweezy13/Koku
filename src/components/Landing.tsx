import { DEMO_ADDRESS } from '../lib/wallet';
import { PhantomGlyph } from './icons';
import HeroRace from './HeroRace';
import type { Profile } from '../lib/profile';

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
            <p className="kicker"><span className="kicker-dot" />Built on Solana · Data by Coingecko API</p>
          )}
          <h1 className="display">
            Is your portfolio <em>actually</em> beating the market?
          </h1>
          <p className="lede">
            Koku replays what you hold today against gold, Bitcoin and the S&amp;P 500, reviews every exit you made,
            and ranks you against each coin’s best traders. Sign in with your wallet, or try the demo first.
          </p>

          <div className="hero-actions">
            <button className="btn btn-primary lg" onClick={onSignIn} disabled={busy}>
              <PhantomGlyph /> {busy ? 'Check your wallet…' : 'Sign in with your wallet'}
            </button>
            {DEMO && <button className="btn btn-ghost lg" onClick={onDemo}>Try the demo wallet</button>}
          </div>
          <p className="hero-note">One free signature proves the wallet is yours. Koku never asks for a transaction and can’t move funds.</p>
          <div className="hero-links">
            <button className="link-btn" onClick={onTour}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M10 8.5l5.5 3.5-5.5 3.5z" fill="currentColor" stroke="none" /></svg>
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
            <button className="btn btn-primary" onClick={onSignIn} disabled={busy}>Sign in with your wallet</button>
            <button className="btn btn-ghost" onClick={onDemo}>Try the demo wallet</button>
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
