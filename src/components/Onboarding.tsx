import { useEffect, useState, type FormEvent } from 'react';
import Sheet from './Sheet';
import RaceArt from './RaceArt';
import { PhantomGlyph } from './icons';
import { LogoMark } from './Logo';
import { BENCHMARKS, WINDOWS, type WindowDays } from '../lib/benchmarks';
import { addWallet, markTourSeen, useProfile, type Profile } from '../lib/profile';
import { DEMO_ADDRESS, isSolanaAddress } from '../lib/wallet';
import { signInWithWallet } from '../lib/auth';
import { shortAddress } from '../lib/format';

const STEPS = [
  {
    kicker: 'Overview',
    title: <>Your portfolio, <em>at a glance</em>.</>,
    text: 'See what your Solana wallet is worth, how it moved today and how it did over the period you pick, all on one card.',
  },
  {
    kicker: 'Holdings',
    title: <>Everything you <em>hold</em>.</>,
    text: 'Every token, what it’s worth and what kind of coin it is, with your entry price and the profit or loss on each.',
  },
  {
    kicker: 'Benchmarks',
    title: <>Measured against the <em>market</em>.</>,
    text: 'Koku puts your portfolio beside gold, Bitcoin and the S&P 500 from the same starting point, so you can see in hindsight whether your picks beat the obvious alternatives.',
  },
  {
    kicker: 'Exits',
    title: <>Every exit, <em>reviewed</em>.</>,
    text: 'Each coin you sold is valued today and at its later peak, so you can see where selling saved you money and where it cost you.',
  },
  {
    kicker: 'Leaderboard',
    title: <>Ranked against the <em>best</em>.</>,
    text: 'Your profit and entry price, ranked against the 50 most profitable traders on the coins you’ve bought the most of.',
  },
] as const;

/** The tour's last step, where a profile is made. */
export const PROFILE_STEP = STEPS.length;

const VISUALS = [OverviewVisual, HoldingsVisual, RaceVisual, ExitVisual, RankVisual];

interface Props {
  start?: number;
  prefill?: string | null;
  onClose: () => void;
  /** Called when the person finishes with a wallet to open. */
  onOpen: (address: string, days: WindowDays) => void;
}

export default function Onboarding({ start = 0, prefill = null, onClose, onOpen }: Props) {
  const [profile, setProfile] = useProfile();
  const last = STEPS.length; // the profile step
  const [step, setStep] = useState(Math.min(start, last));
  const [dir, setDir] = useState<1 | -1>(1);

  const go = (n: number) => { setDir(n > step ? 1 : -1); setStep(Math.max(0, Math.min(last, n))); };
  const close = () => { markTourSeen(); onClose(); };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.key === 'ArrowRight') go(step + 1);
      if (e.key === 'ArrowLeft') go(step - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <Sheet label="Welcome to Koku" onClose={close} wide>
      <div className="tour">
        <div className="tour-top">
          <span className="tour-brand"><LogoMark size={22} /> Welcome to Koku</span>
          {step < last && <button className="link-btn tight" onClick={() => go(last)}>Skip to get started</button>}
        </div>

        <div className="tour-stage" key={step} data-dir={dir}>
          {step < last ? (
            <>
              <div className="tour-visual" aria-hidden="true">{(() => { const V = VISUALS[step]; return <V />; })()}</div>
              <div className="tour-copy">
                <p className="eyebrow">{String(step + 1).padStart(2, '0')} · {STEPS[step].kicker}</p>
                <h2>{STEPS[step].title}</h2>
                <p>{STEPS[step].text}</p>
              </div>
            </>
          ) : profile && !prefill ? (
            <AllSet profile={profile} onOpen={(a) => { markTourSeen(); onOpen(a, profile.days); }} onClose={close} />
          ) : (
            <ProfileStep
              profile={profile}
              prefill={prefill}
              onDone={(p, open) => { setProfile(p); markTourSeen(); if (open) onOpen(open, p.days); else onClose(); }}
            />
          )}
        </div>

        <div className="tour-foot">
          <div className="tour-dots" role="tablist" aria-label="Tour steps">
            {[...STEPS, null].map((_, i) => (
              <button key={i} role="tab" aria-selected={i === step} aria-label={i === last ? 'Your profile' : STEPS[i].kicker} className={i === step ? 'on' : ''} onClick={() => go(i)} />
            ))}
          </div>
          {step < last && (
            <div className="tour-nav">
              {step > 0 && <button className="btn btn-quiet sm" onClick={() => go(step - 1)}>Back</button>}
              <button className="btn btn-primary sm" data-autofocus onClick={() => go(step + 1)}>
                {step === last - 1 ? 'Get started' : 'Next'}
              </button>
            </div>
          )}
        </div>
      </div>
    </Sheet>
  );
}

function ProfileStep({ profile, prefill, onDone }: { profile: Profile | null; prefill: string | null; onDone: (p: Profile, open: string | null) => void }) {
  const [name, setName] = useState(profile?.name ?? '');
  const [address, setAddress] = useState(prefill ?? '');
  const [days, setDays] = useState<WindowDays>(profile?.days ?? 90);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const phantom = async () => {
    setError(null); setBusy(true);
    try { setAddress(await signInWithWallet()); } catch (e) { setError(e instanceof Error ? e.message : 'Couldn’t sign in.'); } finally { setBusy(false); }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    const a = address.trim();
    if (!n) { setError('Add a name so Koku knows what to call you.'); return; }
    if (a && !isSolanaAddress(a)) { setError('That doesn’t look like a Solana address.'); return; }
    let p: Profile = { name: n, wallets: profile?.wallets ?? [], days, createdAt: profile?.createdAt ?? Date.now() };
    if (a) p = addWallet(p, a, a === DEMO_ADDRESS ? 'Demo wallet' : p.wallets.length ? undefined : 'Main wallet');
    onDone(p, a || null);
  };

  return (
    <form className="profile-step get-started" onSubmit={submit}>
      <div className="gs-head">
        <span className="gs-mark"><LogoMark size={40} /></span>
        <div className="tour-copy">
          <p className="eyebrow">Last step · Your profile</p>
          <h2>Create a profile to <em>get started</em>.</h2>
        </div>
      </div>
      <ul className="gs-perks">
        <li><i />Your wallets saved and one tap apart</li>
        <li><i />Koku opens on the period you like</li>
        <li><i />Kept in this browser. No email or password</li>
      </ul>
      <label className="field">
        <span>What should we call you?</span>
        <input value={name} onChange={(e) => { setName(e.target.value); setError(null); }} placeholder="Your name or handle" maxLength={40} autoComplete="nickname" data-autofocus />
      </label>
      <div className="field">
        <span>Your wallet <small>optional</small></span>
        {address
          ? <p className="signed-wallet mono"><i />{address === DEMO_ADDRESS ? 'Demo wallet' : 'Signed in'} · {shortAddress(address)}</p>
          : <p className="field-hint">Sign in with your wallet to save it. One free signature, no transaction.</p>}
      </div>
      <div className="field-actions">
        <button type="button" className="link-btn tight" onClick={phantom} disabled={busy}><PhantomGlyph /> {busy ? 'Confirm in your wallet…' : address && address !== DEMO_ADDRESS ? 'Sign in with another' : 'Sign in with your wallet'}</button>
        <button type="button" className="link-btn tight" onClick={() => { setAddress(DEMO_ADDRESS); setError(null); }}>Use the demo wallet</button>
      </div>
      <div className="field">
        <span>Default period</span>
        <div className="seg" role="radiogroup" aria-label="Default period">
          {WINDOWS.map((w) => (
            <button type="button" key={w.days} role="radio" aria-checked={days === w.days} className={days === w.days ? 'on' : ''} onClick={() => setDays(w.days)}>{w.label}</button>
          ))}
        </div>
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="btn btn-primary lg gs-cta" type="submit">{address.trim() ? 'Create my profile and open my wallet' : 'Create my profile'}</button>
    </form>
  );
}

function AllSet({ profile, onOpen, onClose }: { profile: Profile; onOpen: (a: string) => void; onClose: () => void }) {
  return (
    <div className="profile-step">
      <div className="tour-copy">
        <p className="eyebrow">Your profile</p>
        <h2>You’re all set, <em>{profile.name}</em>.</h2>
        <p>{profile.wallets.length ? 'Pick a saved wallet to open, or close this and sign in with another.' : 'Sign in with your wallet on the home page and it’s saved to your profile.'}</p>
      </div>
      <div className="wallet-chips">
        {profile.wallets.map((w) => (
          <button key={w.address} className="wallet-chip" onClick={() => onOpen(w.address)}><i />{w.label}</button>
        ))}
      </div>
      <div className="profile-submit"><button className="btn btn-quiet" onClick={onClose}>Done</button></div>
    </div>
  );
}

/* ---------- Step pictures: decorative, no real data ---------- */

function OverviewVisual() {
  return (
    <div className="tv tv-overview">
      <div className="tv-head"><span>Portfolio value</span><span className="up">+2.1% today</span></div>
      <div className="tv-big">$12,480</div>
      <p className="tv-verdict">Held over the last 90 days, the portfolio you have today would have gained <b className="up">18.4%</b>.</p>
      <div className="tv-chips">
        {BENCHMARKS.map((b, i) => <span key={b.id} style={{ ['--accent' as string]: b.color, animationDelay: `${150 + i * 90}ms` }}><i />vs {b.label} <b className={i === 1 ? 'down' : 'up'}>{i === 1 ? 'Behind' : 'Ahead'}</b></span>)}
      </div>
    </div>
  );
}

function HoldingsVisual() {
  const rows = [
    { c: 'COIN A', v: '$5,240', p: 42, color: '#ffc53d' },
    { c: 'COIN B', v: '$3,120', p: 25, color: '#7fa8ff' },
    { c: 'COIN C', v: '$2,370', p: 19, color: '#63d7cf' },
    { c: 'Other', v: '$1,750', p: 14, color: '#6e7891' },
  ];
  let start = 0;
  const arcs = rows.map((r) => { const a = { ...r, start }; start += r.p; return a; });
  return (
    <div className="tv tv-hold">
      <div className="tv-head"><span>Example holdings</span><b>4 tokens</b></div>
      <div className="tv-hold-body">
        <svg viewBox="0 0 42 42" className="tv-donut">
          {arcs.map((a, i) => <circle key={a.c} cx="21" cy="21" r="15.9" fill="none" stroke={a.color} strokeWidth="5" strokeDasharray={`${a.p - 1.2} ${100 - a.p + 1.2}`} strokeDashoffset={25 - a.start} style={{ animationDelay: `${i * 90}ms` }} />)}
        </svg>
        <div className="tv-hold-list">
          {rows.map((r, i) => <div key={r.c} className="tv-row" style={{ animationDelay: `${120 + i * 80}ms` }}><b><i style={{ background: r.color }} />{r.c}</b><span>{r.v}</span><span>{r.p}%</span></div>)}
        </div>
      </div>
    </div>
  );
}

function RaceVisual() {
  return (
    <div className="tv tv-race">
      <div className="tv-head"><span>Example portfolio</span><b>+18.4%</b></div>
      <RaceArt />
      <div className="preview-chips">
        {BENCHMARKS.map((b) => <span key={b.id} style={{ ['--accent' as string]: b.color }}><i />{b.label}</span>)}
      </div>
    </div>
  );
}

function ExitVisual() {
  const rows = [
    { c: 'COIN A', sold: '$2,400', now: '$610', tag: 'Good exit', good: true },
    { c: 'COIN B', sold: '$900', now: '$3,150', tag: 'Sold early', good: false },
    { c: 'COIN C', sold: '$1,280', now: '$440', tag: 'Good exit', good: true },
  ];
  return (
    <div className="tv tv-exit">
      <div className="tv-head"><span>Your exits saved you</span><b>$380</b></div>
      {rows.map((r, i) => (
        <div key={r.c} className="tv-row" style={{ animationDelay: `${120 + i * 90}ms` }}>
          <b>{r.c}</b><span>{r.sold}</span><span className={r.good ? 'up' : 'down'}>{r.now}</span>
          <em className={`tag ${r.good ? "tag-good" : "tag-early"}`}>{r.tag}</em>
        </div>
      ))}
    </div>
  );
}

function RankVisual() {
  return (
    <div className="tv tv-rank">
      <div className="tv-head"><span>Top 50 traders on COIN A</span><b>#12</b></div>
      <div className="tv-track"><i style={{ left: '24%' }} /></div>
      <div className="tv-scale"><span>#1</span><span>#25</span><span>#50</span></div>
      <p>Your entry was cheaper than <b>38</b> of the top 50, and you’re up <b className="up">+$4.2K</b>.</p>
    </div>
  );
}
