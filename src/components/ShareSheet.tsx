import { useEffect, useMemo, useState } from 'react';
import Sheet from './Sheet';

type Theme = 'night' | 'gold';

interface Props {
  /** Numbers-only query for /api/card and /s (no address, no holdings). */
  query: URLSearchParams;
  /** Label for the optional selling figure, or null when there is none. */
  extraLabel: string | null;
  /** The text that goes with the post on X. */
  postText: string;
  onClose: () => void;
}

const THEMES: { id: Theme; label: string }[] = [
  { id: 'night', label: 'Night' },
  { id: 'gold', label: 'Gold' },
];

/** Customize the scorecard picture, then copy it, save it or post it. */
export default function ShareSheet({ query, extraLabel, postText, onClose }: Props) {
  const [theme, setTheme] = useState<Theme>('night');
  const [extra, setExtra] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const q = useMemo(() => {
    const p = new URLSearchParams(query);
    if (!extra) p.delete('ph');
    if (theme === 'gold') p.set('t', 'gold');
    return p.toString();
  }, [query, extra, theme]);
  const image = `/api/card?${q}&v=3`;
  const link = `${window.location.origin}/s?${q}`;
  const xHref = `https://x.com/intent/post?text=${encodeURIComponent(postText)}&url=${encodeURIComponent(link)}`;
  const blob = () => fetch(image).then((r) => { if (!r.ok) throw new Error('card'); return r.blob(); });
  const canShareFiles = typeof navigator !== 'undefined' && 'canShare' in navigator;

  useEffect(() => { setLoaded(false); }, [image]);
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(null), 2200); return () => clearTimeout(t); }, [note]);

  const copy = async () => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob() })]);
      setNote('Image copied');
    } catch { setNote('Your browser blocked copying. Try Download.'); }
  };
  const download = async () => {
    try {
      const url = URL.createObjectURL(await blob());
      const a = Object.assign(document.createElement('a'), { href: url, download: 'koku-scorecard.png' });
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { setNote('Couldn’t make the image. Try again.'); }
  };
  const share = async () => {
    try {
      const file = new File([await blob()], 'koku-scorecard.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text: postText, url: link });
      else window.open(xHref, '_blank', 'noopener');
    } catch (e) { if ((e as Error)?.name !== 'AbortError') window.open(xHref, '_blank', 'noopener'); }
  };

  return (
    <Sheet label="Share your scorecard" onClose={onClose} wide>
      <div className="share-sheet">
        <h2>Share your scorecard</h2>
        <div className={`share-preview ${loaded ? 'ready' : ''}`}>
          <img src={image} alt="Your Koku scorecard" onLoad={() => setLoaded(true)} />
          {!loaded && <span className="share-loading">Drawing your card…</span>}
        </div>
        <div className="share-options">
          <div className="share-themes" role="radiogroup" aria-label="Card style">
            {THEMES.map((t) => (
              <button key={t.id} type="button" role="radio" aria-checked={theme === t.id} className={`theme-chip theme-${t.id} ${theme === t.id ? 'on' : ''}`} onClick={() => setTheme(t.id)}>
                <i />{t.label}
              </button>
            ))}
          </div>
          {extraLabel && (
            <label className="share-toggle">
              <input type="checkbox" checked={extra} onChange={(e) => setExtra(e.target.checked)} />
              <span />{extraLabel}
            </label>
          )}
        </div>
        <div className="share-actions">
          <button className="btn btn-light" onClick={copy}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2.5" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></svg>
            Copy image
          </button>
          <a className="btn btn-ghost" href={xHref} target="_blank" rel="noopener noreferrer" onClick={(e) => { if (canShareFiles && matchMedia('(pointer: coarse)').matches) { e.preventDefault(); void share(); } }}>
            <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M18.9 2H22l-6.8 7.8L23 22h-6.2l-4.8-6.3L6.4 22H3.3l7.3-8.3L1 2h6.3l4.4 5.8L18.9 2Zm-1.1 18h1.7L6.3 3.9H4.5L17.8 20Z" /></svg>
            Post on X
          </a>
          <button className="btn btn-ghost icon-btn" onClick={download} aria-label="Download image" title="Download image">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
          </button>
        </div>
        <p className="share-foot" aria-live="polite">{note ?? 'The card shows numbers only. Your wallet address is never on it.'}</p>
      </div>
    </Sheet>
  );
}
