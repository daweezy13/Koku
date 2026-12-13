import { useEffect, useRef, useState } from 'react';
import Sheet from './Sheet';
import { WINDOWS, type WindowDays } from '../lib/benchmarks';
import { shortAddress } from '../lib/format';
import { addWallet, initials, MAX_WALLETS, useProfile, type Profile, type SavedWallet } from '../lib/profile';
import { isSolanaAddress } from '../lib/wallet';
import { useVerified } from '../lib/auth';

export function Avatar({ name, size = 30 }: { name: string; size?: number }) {
  return <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.38 }} aria-hidden="true">{initials(name)}</span>;
}

/** The avatar in the top bar, with saved wallets one tap away. */
export function ProfileMenu({ profile, current, onOpen, onEdit, onTour, onSignOut }: {
  profile: Profile;
  current: string | null;
  onOpen: (address: string) => void;
  onEdit: () => void;
  onTour: () => void;
  onSignOut: () => void;
}) {
  const verified = useVerified();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  const pick = (fn: () => void) => () => { setOpen(false); fn(); };

  return (
    <div className="pmenu" ref={ref}>
      <button className={`pmenu-btn ${open ? 'open' : ''}`} onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open}>
        <Avatar name={profile.name} size={26} />
        <span className="pmenu-name">{profile.name}</span>
        <svg className="caret" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open && (
        <div className="pmenu-pop" role="menu">
          <div className="pmenu-head">
            <Avatar name={profile.name} size={38} />
            <div><b>{profile.name}</b><small>Saved in this browser</small></div>
          </div>
          <p className="pmenu-label">Your wallets</p>
          {profile.wallets.length === 0 && <p className="pmenu-empty">No saved wallets yet. Sign in with a wallet and it’s saved here.</p>}
          {profile.wallets.map((w) => (
            <button key={w.address} role="menuitem" className={`pmenu-item ${w.address === current ? 'on' : ''}`} onClick={pick(() => onOpen(w.address))}>
              <i className="dot" /><span>{w.label}</span><small>{verified.some((v) => v.address === w.address) ? 'Signed in · ' : ''}{shortAddress(w.address)}</small>
            </button>
          ))}
          <div className="pmenu-sep" />
          <button role="menuitem" className="pmenu-item" onClick={pick(onEdit)}><Icon d="M4 20h4L19 9l-4-4L4 16v4z" /><span>Edit profile</span></button>
          <button role="menuitem" className="pmenu-item" onClick={pick(onTour)}><Icon d="M12 3l2.6 5.6L20 9.3l-4.2 4 1.1 6L12 16.4 7.1 19.3l1.1-6-4.2-4 5.4-.7z" /><span>Take the tour</span></button>
          {verified.length > 0 && <button role="menuitem" className="pmenu-item" onClick={pick(onSignOut)}><Icon d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" /><span>Sign out</span></button>}
        </div>
      )}
    </div>
  );
}

function Icon({ d }: { d: string }) {
  return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
}

/** Edit the name, saved wallets and default window, or delete the profile. */
export function ProfileSheet({ onClose, onOpen }: { onClose: () => void; onOpen: (address: string, days: WindowDays) => void }) {
  const [profile, setProfile] = useProfile();
  const [name, setName] = useState(profile?.name ?? '');
  const [wallets, setWallets] = useState<SavedWallet[]>(profile?.wallets ?? []);
  const [days, setDays] = useState<WindowDays>(profile?.days ?? 90);
  const [add, setAdd] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  if (!profile) return null;

  const addOne = () => {
    const a = add.trim();
    if (!isSolanaAddress(a)) { setError('That doesn’t look like a Solana address.'); return; }
    if (wallets.some((w) => w.address === a)) { setError('That wallet is already saved.'); return; }
    setWallets(addWallet({ ...profile, wallets }, a).wallets);
    setAdd(''); setError(null);
  };
  const save = () => {
    if (!name.trim()) { setError('Your profile needs a name.'); return; }
    setProfile({ ...profile, name: name.trim(), wallets, days });
    onClose();
  };

  return (
    <Sheet label="Your profile" onClose={onClose}>
      <div className="psheet">
        <div className="psheet-head">
          <Avatar name={name || profile.name} size={52} />
          <div>
            <p className="eyebrow">Your profile</p>
            <h2>{name.trim() || profile.name}</h2>
          </div>
        </div>
        <label className="field">
          <span>Name</span>
          <input value={name} onChange={(e) => { setName(e.target.value); setError(null); }} maxLength={40} />
        </label>

        <div className="field">
          <span>Saved wallets <small>{wallets.length} of {MAX_WALLETS}</small></span>
          <ul className="wlist">
            {wallets.map((w, i) => (
              <li key={w.address}>
                <input
                  className="wlist-label" value={w.label} maxLength={30} aria-label={`Name for ${shortAddress(w.address)}`}
                  onChange={(e) => setWallets(wallets.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
                />
                <code>{shortAddress(w.address)}</code>
                <button className="icon-btn" onClick={() => { save(); onOpen(w.address, days); }} title="Open" aria-label={`Open ${w.label}`}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                </button>
                <button className="icon-btn danger" onClick={() => setWallets(wallets.filter((_, j) => j !== i))} title="Remove" aria-label={`Remove ${w.label}`}>
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
                </button>
              </li>
            ))}
          </ul>
          {wallets.length < MAX_WALLETS && (
            <div className="wlist-add">
              <input value={add} onChange={(e) => { setAdd(e.target.value); setError(null); }} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addOne(); } }} placeholder="Add an address · sign in to open it" spellCheck={false} className="mono" />
              <button className="btn btn-quiet sm" onClick={addOne}>Add</button>
            </div>
          )}
        </div>

        <div className="field">
          <span>Default window</span>
          <div className="seg" role="radiogroup" aria-label="Default window">
            {WINDOWS.map((w) => (
              <button key={w.days} role="radio" aria-checked={days === w.days} className={days === w.days ? 'on' : ''} onClick={() => setDays(w.days)}>{w.label}</button>
            ))}
          </div>
        </div>

        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="psheet-foot">
          {confirmDelete ? (
            <span className="confirm">
              Delete this profile from this browser?
              <button className="link-btn tight danger" onClick={() => { setProfile(null); onClose(); }}>Delete</button>
              <button className="link-btn tight" onClick={() => setConfirmDelete(false)}>Keep</button>
            </span>
          ) : (
            <button className="link-btn tight danger" onClick={() => setConfirmDelete(true)}>Delete profile</button>
          )}
          <div className="psheet-actions">
            <button className="btn btn-quiet sm" onClick={onClose}>Cancel</button>
            <button className="btn btn-primary sm" onClick={save}>Save changes</button>
          </div>
        </div>
      </div>
    </Sheet>
  );
}
