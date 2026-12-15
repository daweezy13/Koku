import { useEffect, useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import Onboarding, { PROFILE_STEP } from './components/Onboarding';
import { ProfileMenu, ProfileSheet } from './components/Profile';
import { addWallet, markTourSeen, tourSeen, useProfile } from './lib/profile';
import { restartWalk } from './lib/walkthrough';
import Landing from './components/Landing';
import Dashboard, { TABS, type TabId } from './components/Dashboard';
import { Logo } from './components/Logo';
import { useKoku } from './lib/useKoku';
import { usePrefs, WINDOWS, type WindowDays } from './lib/benchmarks';
import { DEMO_ADDRESS, disconnectWallet, isSolanaAddress } from './lib/wallet';
import { canOpen, signOut, useSignIn, useVerified } from './lib/auth';
import { PhantomGlyph } from './components/icons';
import { shortAddress } from './lib/format';
import { CoingeckoCredit } from './components/CoingeckoCredit';

function readUrl(): { address: string | null; blocked: boolean; days: WindowDays; tab: TabId } {
  const p = new URLSearchParams(window.location.search);
  const raw = p.get('address');
  const valid = raw && isSolanaAddress(raw) ? raw : null;
  // Only the demo wallet and wallets signed in on this device open from a link.
  const a = valid && canOpen(valid) ? valid : null;
  const d = Number(p.get('days'));
  const t = p.get('tab');
  return {
    address: a,
    blocked: Boolean(valid && !a),
    days: (WINDOWS.find((w) => w.days === d)?.days ?? 90) as WindowDays,
    tab: (TABS.find((x) => x.id === t)?.id ?? 'overview') as TabId,
  };
}

export default function App() {
  const initial = readUrl();
  const [address, setAddress] = useState<string | null>(initial.address);
  const [days, setDays] = useState<WindowDays>(initial.days);
  const [tab, setTab] = useState<TabId>(initial.tab);
  const prefs = usePrefs();
  const state = useKoku(address, days, prefs.benchmarks);
  const [profile, setProfile] = useProfile();
  const [tour, setTour] = useState<{ step: number; prefill: string | null } | null>(null);
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState<string | null>(initial.blocked ? 'Sign in with that wallet to open it. Koku only opens wallets you’ve verified you own.' : null);
  const verified = useVerified();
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
  const startTour = (step = 0, prefill: string | null = null) => { setInvite(false); if (step === 0) restartWalk(); setTour({ step, prefill }); };
  const saved = address ? profile?.wallets.find((w) => w.address === address) : undefined;
  // Signing in saves the wallet: straight into the profile, or into a new one.
  const signedIn = (a: string) => {
    setNotice(null);
    open(a);
    if (profile) setProfile(addWallet(profile, a, profile.wallets.length ? undefined : 'Main wallet'));
    else startTour(PROFILE_STEP, a);
  };
  const signIn = useSignIn(signedIn);
  const guardedOpen = (a: string, d?: WindowDays) => { if (canOpen(a)) open(a, d); else { setAddress(null); void signIn.run(a); } };
  const reset = () => { void disconnectWallet(); setAddress(null); setTab('overview'); };
  const leave = () => { signOut(); setNotice(null); reset(); };
  const isDemo = address === DEMO_ADDRESS && !verified.some((v) => v.address === address);
  const toast = notice ?? signIn.error;

  return (
    <div className="app">
      <div className="glow" aria-hidden="true" />
      <header className="topbar">
        <button className="brand" onClick={reset} aria-label="Koku home">
          <Logo />
        </button>
        <div className="who">
          {address && <WalletPill address={address} label={saved?.label} />}
          {address && isDemo && (
            <button className="btn btn-primary sm" onClick={() => void signIn.run()} disabled={signIn.busy}>
              <PhantomGlyph /> {signIn.busy ? <><span className="long">Confirm in your wallet…</span><span className="short">Confirm…</span></> : <><span className="long">Sign in with yours</span><span className="short">Sign in</span></>}
            </button>
          )}
          {address && (
            <button className="btn btn-quiet sm change-btn" onClick={reset} aria-label="Change wallet" title="Change wallet">
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M3 5.5h9.5L10 3M13 10.5H3.5L6 13" /></svg>
              <span>Change wallet</span>
            </button>
          )}
          {profile
            ? <ProfileMenu profile={profile} current={address} onOpen={(a) => guardedOpen(a)} onEdit={() => setEditing(true)} onTour={() => startTour(0)} onSignOut={leave} />
            : address && !isDemo && <button className="btn btn-ghost sm" onClick={() => startTour(PROFILE_STEP, address)}>Create profile</button>}
        </div>
      </header>

      <main>
        {address
          ? <Dashboard address={address} days={days} onDays={setDays} tab={tab} onTab={setTab} state={state} />
          : <Landing onOpen={guardedOpen} onDemo={() => open(DEMO_ADDRESS)} onSignIn={() => void signIn.run()} busy={signIn.busy} onTour={() => startTour(0)} profile={profile} />}
      </main>

      {toast && (
        <aside className="invite notice" role="alert">
          <div className="invite-copy"><b>Sign-in needed</b><span>{toast}</span></div>
          <button className="icon-btn" onClick={() => { setNotice(null); signIn.clear(); }} aria-label="Dismiss">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </aside>
      )}
      {invite && !address && !toast && (
        <aside className="invite" role="status">
          <div className="invite-copy"><b>New to Koku?</b><span>A quick look at the five views, then how to get started.</span></div>
          <button className="btn btn-primary sm" onClick={() => startTour(0)}>Take the tour</button>
          <button className="icon-btn" onClick={() => { setInvite(false); markTourSeen(); }} aria-label="Dismiss">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </aside>
      )}
      {tour && <Onboarding start={tour.step} prefill={tour.prefill} onClose={() => setTour(null)} onOpen={(a, d) => { setTour(null); guardedOpen(a, d); }} />}
      {editing && <ProfileSheet onClose={() => setEditing(false)} onOpen={(a, d) => { setEditing(false); guardedOpen(a, d); }} />}

      <footer className="footer">
        <CoingeckoCredit />
        <p>
          Holdings, trades and PnL come from Coingecko’s onchain data for Solana. The benchmark comparison uses today’s holdings
          and daily closing prices, so trades made during the period don’t affect it. Not financial advice.
        </p>
      </footer>
      <Analytics />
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
