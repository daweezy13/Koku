import { useEffect, useRef, useState, type ReactNode } from 'react';
import { toCanvas } from 'html-to-image';
import { LogoMark } from './Logo';
import { BRAND } from '../lib/brand';
import { COINGECKO_SYMBOL } from './CoingeckoCredit';

// Wraps a chart of the person’s own data: an optional faint Koku mark behind it (the race only), and a
// button at the top right that copies, downloads or shares the chart as a
// picture. The picture adds a title and the site, never the wallet address.

type Status = 'idle' | 'working' | 'copied' | 'saved' | 'shared' | 'failed';

export default function ChartFrame({ title, file, className = '', mark = false, children }: { title: string; file: string; className?: string; mark?: boolean; children: ReactNode }) {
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

  // The chart is captured as it sits on the page, then laid on a larger canvas
  // with a title above and the site below, so the page layout never shifts.
  const picture = async (): Promise<Blob> => {
    const node = ref.current;
    if (!node) throw new Error('No chart');
    const scale = 2;
    const shot = await toCanvas(node, {
      pixelRatio: scale,
      backgroundColor: BRAND.ink800,
      filter: (el) => !(el instanceof HTMLElement && el.dataset.noshare !== undefined),
    });
    const pad = 28 * scale;
    const head = 58 * scale;
    const foot = 34 * scale;
    const out = document.createElement('canvas');
    out.width = shot.width + pad * 2;
    out.height = shot.height + head + foot + pad;
    const ctx = out.getContext('2d');
    if (!ctx) throw new Error('No canvas');
    const css = getComputedStyle(document.documentElement);
    const font = (v: string, fallback: string) => css.getPropertyValue(v).trim() || fallback;
    ctx.fillStyle = BRAND.ink800;
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.textBaseline = 'middle';
    ctx.fillStyle = BRAND.gold400;
    ctx.font = `600 ${15 * scale}px ${font('--sans', 'sans-serif')}`;
    ctx.fillText('koku', pad, pad + 10 * scale);
    ctx.fillStyle = BRAND.ivory;
    ctx.font = `400 ${20 * scale}px ${font('--serif', 'serif')}`;
    ctx.fillText(title, pad, pad + 36 * scale, out.width - pad * 2);
    ctx.drawImage(shot, pad, head + pad / 2);
    ctx.fillStyle = BRAND.slate500;
    ctx.font = `500 ${11 * scale}px ${font('--mono', 'monospace')}`;
    ctx.textAlign = 'right';
    const creditY = out.height - foot / 2 - pad / 4;
    const gecko = await loadImage(COINGECKO_SYMBOL).catch(() => null);
    const g = 14 * scale;
    const right = out.width - pad;
    if (gecko) {
      ctx.drawImage(gecko, right - g, creditY - g / 2, g, g);
      ctx.fillText(`${window.location.host} · Data by`, right - g - 6 * scale, creditY);
    } else {
      ctx.fillText(`${window.location.host} · Data by Coingecko API`, right, creditY);
    }
    return new Promise((resolve, reject) => out.toBlob((b) => (b ? resolve(b) : reject(new Error('No image'))), 'image/png'));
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

  const label = { idle: 'Share', working: 'Creating image…', copied: 'Copied', saved: 'Saved', shared: 'Shared', failed: 'Try again' }[status];

  return (
    <div className={`chart-frame ${className}`} ref={ref}>
      {mark && <div className="chart-watermark" aria-hidden="true"><LogoMark size={96} /><span>koku</span></div>}
      {children}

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

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = reject;
    im.src = src;
  });
}
