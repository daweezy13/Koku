import { useEffect, useState } from 'react';
import Landing from './components/Landing';
import Dashboard, { TABS, type TabId } from './components/Dashboard';
import { Logo } from './components/Logo';
import { useKoku } from './lib/useKoku';
import { WINDOWS, type WindowDays } from './lib/benchmarks';
import { disconnectWallet, isSolanaAddress } from './lib/wallet';
import { shortAddress } from './lib/format';

function readUrl(): { address: string | null; days: WindowDays; tab: TabId } {
  const p = new URLSearchParams(window.location.search);
  const a = p.get('address');
  const d = Number(p.get('days'));
  const t = p.get('tab');
  return {
    address: a && isSolanaAddress(a) ? a : null,
    days: (WINDOWS.find((w) => w.days === d)?.days ?? 90) as WindowDays,
    tab: (TABS.find((x) => x.id === t)?.id ?? 'overview') as TabId,
  };
}

export default function App() {
  const initial = readUrl();
  const [address, setAddress] = useState<string | null>(initial.address);
  const [days, setDays] = useState<WindowDays>(initial.days);
  const [tab, setTab] = useState<TabId>(initial.tab);
  const state = useKoku(address, days);

  // Keep the URL shareable: ?address=...&days=...&tab=...
  useEffect(() => {
    const p = new URLSearchParams();
    if (address) {
      p.set('address', address);
      p.set('days', String(days));
      if (tab !== 'overview') p.set('tab', tab);
    }
    const q = p.toString();
    window.history.replaceState(null, '', q ? `?${q}` : window.location.pathname);
  }, [address, days, tab]);

  const open = (a: string) => { setTab('overview'); setAddress(a); window.scrollTo({ top: 0 }); };
  const reset = () => { void disconnectWallet(); setAddress(null); setTab('overview'); };

  return (
    <div className="app">
      <div className="glow" aria-hidden="true" />
      <header className="topbar">
        <button className="brand" onClick={reset} aria-label="Koku home">
          <Logo />
        </button>
        {address && (
          <div className="who">
            <WalletPill address={address} />
            <button className="btn btn-quiet sm" onClick={reset}>Change wallet</button>
          </div>
        )}
      </header>

      <main>
        {address
          ? <Dashboard address={address} days={days} onDays={setDays} tab={tab} onTab={setTab} state={state} />
          : <Landing onAddress={open} />}
      </main>

      <footer className="footer">
        <a className="attribution" href="https://www.coingecko.com/en/api" target="_blank" rel="noopener noreferrer">
          Data by Coingecko API
        </a>
        <p>
          Holdings, trades and PnL come from Coingecko’s onchain wallet data on Solana. The benchmark race replays today’s
          holdings against daily closing prices, so trades inside the window don’t move the line. Not financial advice.
        </p>
      </footer>
    </div>
  );
}

function WalletPill({ address }: { address: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch { /* clipboard blocked: nothing to do */ }
  };
  return (
    <button className={`addr-pill ${copied ? 'copied' : ''}`} onClick={copy} title="Copy address">
      <i />{copied ? 'Copied' : shortAddress(address)}
    </button>
  );
}
