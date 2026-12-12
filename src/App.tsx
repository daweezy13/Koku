import { useEffect, useState } from 'react';
import Landing from './components/Landing';
import Dashboard from './components/Dashboard';
import { useKoku } from './lib/useKoku';
import { WINDOWS, type WindowDays } from './lib/benchmarks';
import { disconnectWallet, isSolanaAddress } from './lib/wallet';
import { shortAddress } from './lib/format';

function readUrl(): { address: string | null; days: WindowDays } {
  const p = new URLSearchParams(window.location.search);
  const a = p.get('address');
  const d = Number(p.get('days'));
  return {
    address: a && isSolanaAddress(a) ? a : null,
    days: (WINDOWS.find((w) => w.days === d)?.days ?? 90) as WindowDays,
  };
}

export default function App() {
  const initial = readUrl();
  const [address, setAddress] = useState<string | null>(initial.address);
  const [days, setDays] = useState<WindowDays>(initial.days);
  const state = useKoku(address, days);

  // Keep the URL shareable: ?address=...&days=...
  useEffect(() => {
    const p = new URLSearchParams();
    if (address) { p.set('address', address); p.set('days', String(days)); }
    const q = p.toString();
    window.history.replaceState(null, '', q ? `?${q}` : window.location.pathname);
  }, [address, days]);

  const reset = () => { void disconnectWallet(); setAddress(null); };

  return (
    <div className="app">
      <div className="glow" aria-hidden="true" />
      <header className="topbar">
        <button className="brand" onClick={reset} aria-label="Koku home">
          <RulerMark /> <span>Koku</span>
        </button>
        {address && (
          <div className="who">
            <span className="addr-pill"><i />{shortAddress(address)}</span>
            <button className="btn btn-quiet sm" onClick={reset}>Change wallet</button>
          </div>
        )}
      </header>

      <main>
        {address
          ? <Dashboard address={address} days={days} onDays={setDays} state={state} />
          : <Landing onAddress={setAddress} />}
      </main>

      <footer className="footer">
        <a className="attribution" href="https://www.coingecko.com/en/api" target="_blank" rel="noopener noreferrer">
          Data by Coingecko API
        </a>
        <p>
          Holdings and trading PnL come from Coingecko’s onchain wallet data on Solana. The race replays today’s holdings
          against daily closing prices, so trades inside the window don’t move the line. Not financial advice.
        </p>
      </footer>
    </div>
  );
}

function RulerMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 32 32" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
        <path d="M5 25h22" />
        <path d="M8 25v-4M12.5 25v-8M17 25v-4M21.5 25v-12M26 25v-4" />
      </g>
    </svg>
  );
}
