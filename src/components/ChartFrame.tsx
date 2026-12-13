import { useEffect, useRef, useState, type ReactNode } from 'react';
import { toBlob } from 'html-to-image';
import { LogoMark } from './Logo';

// Wraps a chart of the person's own data: a faint Koku mark behind it, and a
// button at the top right that copies, downloads or shares the chart as a
// picture. The picture carries a title and the site, never the wallet address.

type Status = 'idle' | 'working' | 'copied' | 'saved' | 'shared' | 'failed';

export default function ChartFrame({ title, file, className = '', children }: { title: string; file: string; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<Status>('idle');
  const canShare = typeof navigator !== 'undefined' && typeof navigator.canShare === 'function'
    && navigator.canShare({ files: [new File([new Blob()], 'x.png', { type: 'image/png' })] });
  const canCopy = typeof window !== 'undefined' && 'ClipboardItem' in window && Boolean(navigator.clipboard?.write);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);

  useEffect(() => {
    if (status === 'idle' || status === 'working') return;
    const t = setTimeout(() => setStatus('idle'), 1800);
    return () => clearTimeout(t);
  }, [status]);

  const picture = async (): Promise<Blob> => {
    const node = ref.current;
    if (!node) throw new Error('No chart');
    node.classList.add('exporting');
    try {
      const blob = await toBlob(node, {
        pixelRatio: 2,
        backgroundColor: '#0B1220',
        filter: (el) => !(el instanceof HTMLElement && el.dataset.noshare !== undefined),
      });
      if (!blob) throw new Error('No image');
      return blob;
    } finally {
      node.classList.remove('exporting');
    }
  };

  const act = async (kind: 'copy' | 'save' | 'share') => {
    setOpen(false);
    setStatus('working');
    try {
      if (kind === 'copy') {
        // Safari wants the promise handed to ClipboardItem straight away.
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': picture() })]);
        setStatus('copied');
      } else if (kind === 'share') {
        const blob = await picture();
        await navigator.share({ files: [new File([blob], `${file}.png`, { type: 'image/png' })], title: `Koku · ${title}` });
        setStatus('shared');
      } else {
        const blob = await picture();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = `${file}.png`; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        setStatus('saved');
      }
    } catch (e) {
      setStatus(e instanceof DOMException && e.name === 'AbortError' ? 'idle' : 'failed');
    }
  };

  const label = { idle: 'Share', working: 'Making image…', copied: 'Copied', saved: 'Saved', shared: 'Shared', failed: 'Try again' }[status];

  return (
    <div className={`chart-frame ${className}`} ref={ref}>
      <div className="chart-export-only chart-export-head">
        <span className="chart-export-brand"><LogoMark size={20} /> koku</span>
        <b>{title}</b>
      </div>
      <div className="chart-watermark" aria-hidden="true"><LogoMark size={96} /><span>koku</span></div>
      {children}
      <div className="chart-export-only chart-export-foot">{window.location.host} · Data by Coingecko API</div>

      <div className="chart-share" data-noshare>
        <button className={`chart-share-btn ${status}`} onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} disabled={status === 'working'} title="Copy or share this chart">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {status === 'copied' || status === 'saved' || status === 'shared'
              ? <path d="M5 12.5l4.5 4.5L19 7" />
              : <><path d="M12 15V3M7 8l5-5 5 5" /><path d="M5 13v6a2 2 0 002 2h10a2 2 0 002-2v-6" /></>}
          </svg>
          <span>{label}</span>
        </button>
        {open && (
          <div className="chart-share-pop" role="menu">
            {canCopy && <button role="menuitem" onClick={() => void act('copy')}>Copy image</button>}
            {canShare && <button role="menuitem" onClick={() => void act('share')}>Share…</button>}
            <button role="menuitem" onClick={() => void act('save')}>Download PNG</button>
          </div>
        )}
      </div>
    </div>
  );
}
