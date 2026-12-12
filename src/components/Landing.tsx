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
    <section className="landing">
      <RaceArt />
      <div className="landing-copy">
        <p className="eyebrow">For Solana holders</p>
        <h1 className="display">
          Is your bag <em>actually</em> beating gold?
        </h1>
        <p className="lede">
          Connect a wallet and Koku replays what you hold today against gold, Bitcoin and the S&amp;P 500,
          then shows the risk you took to get there. No sign-up, no spreadsheets.
        </p>

        <div className="cta-row">
          <button className="btn btn-primary" onClick={connect} disabled={connecting}>
            <PhantomGlyph /> {connecting ? 'Connecting…' : 'Connect Phantom'}
          </button>
          {DEMO && (
            <button className="btn btn-ghost" onClick={() => onAddress(DEMO)}>Try a demo wallet</button>
          )}
        </div>

        <form className="address-form" onSubmit={submit}>
          <input
            value={input}
            onChange={(e) => { setInput(e.target.value); setError(null); }}
            placeholder="or paste any Solana address"
            spellCheck={false}
            autoComplete="off"
            aria-label="Solana address"
          />
          <button className="btn btn-quiet" type="submit">Measure</button>
        </form>
        {error && <p className="form-error" role="alert">{error}</p>}

        <ul className="landing-points">
          <li><span>01</span>Read-only. Koku never asks you to sign anything.</li>
          <li><span>02</span>Benchmarks you can hold on Solana: PAXG gold and SPYx S&amp;P 500.</li>
          <li><span>03</span>Paper hands report: what every coin you sold would be worth today.</li>
          <li><span>04</span>Your rank against each coin’s top 50 traders, and a card to post on X.</li>
        </ul>
      </div>
    </section>
  );
}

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
