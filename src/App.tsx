import { useEffect, useState } from 'react';
import Onboarding from './components/Onboarding';
import { ProfileMenu, ProfileSheet } from './components/Profile';
import { addWallet, markTourSeen, tourSeen, useProfile } from './lib/profile';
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
  const [profile, setProfile] = useProfile();
  const [tour, setTour] = useState<{ step: number; prefill: string | null } | null>(null);
  const [editing, setEditing] = useState(false);
  // First visit: a small invite to the tour, never a pop-up over the page.
  const [invite, setInvite] = useState(false);
  useEffect(() => {
    if (tourSeen() || profile || initial.address) return;
    const t = setTimeout(() => setInvite(true), 1400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  const open = (a: string, d?: WindowDays) => {
    setTab('overview');
    setAddress(a);
    setDays(d ?? profile?.days ?? days);
    setInvite(false);
    window.scrollTo({ top: 0 });
  };
  const startTour = (step = 0, prefill: string | null = null) => { setInvite(false); setTour({ step, prefill }); };
  const saved = address ? profile?.wallets.find((w) => w.address === address) : undefined;
  const saveCurrent = () => {
    if (!address) return;
    if (profile) setProfile(addWallet(profile, address));
    else startTour(3, address);
  };
  const reset = () => { void disconnectWallet(); setAddress(null); setTab('overview'); };

  return (
    <div className="app">
      <div className="glow" aria-hidden="true" />
      <header className="topbar">
        <button className="brand" onClick={reset} aria-label="Koku home">
          <Logo />
        </button>
        <div className="who">
          {address && <WalletPill address={address} label={saved?.label} />}
          {address && !saved && (
            <button className="btn btn-quiet sm save-btn" onClick={saveCurrent} title="Save this wallet to your profile">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z" /></svg>
              Save
            </button>
          )}
          {address && <button className="btn btn-quiet sm" onClick={reset}>Change wallet</button>}
          {profile
            ? <ProfileMenu profile={profile} current={address} onOpen={(a) => open(a)} onEdit={() => setEditing(true)} onTour={() => startTour(0)} />
            : <button className="btn btn-ghost sm" onClick={() => startTour(3, address)}>Create profile</button>}
        </div>
      </header>

      <main>
        {address
          ? <Dashboard address={address} days={days} onDays={setDays} tab={tab} onTab={setTab} state={state} />
          : <Landing onAddress={(a) => open(a)} onTour={() => startTour(0)} profile={profile} />}
      </main>

      {invite && !address && (
        <aside className="invite" role="status">
          <div className="invite-copy"><b>New to Koku?</b><span>Four quick screens on what it shows and how to save your wallets.</span></div>
          <button className="btn btn-primary sm" onClick={() => startTour(0)}>Take the tour</button>
          <button className="icon-btn" onClick={() => { setInvite(false); markTourSeen(); }} aria-label="Dismiss">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </aside>
      )}
      {tour && <Onboarding start={tour.step} prefill={tour.prefill} onClose={() => setTour(null)} onOpen={(a, d) => { setTour(null); open(a, d); }} />}
      {editing && <ProfileSheet onClose={() => setEditing(false)} onOpen={(a, d) => { setEditing(false); open(a, d); }} />}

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

function WalletPill({ address, label }: { address: string; label?: string }) {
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
      <i />{copied ? 'Copied' : label ? <>{label}<small>{shortAddress(address)}</small></> : shortAddress(address)}
    </button>
  );
}
