// /s?…: the link people post on X. Crawlers read the og: and twitter: tags and
// show the card picture; people are sent on to the app.
import { compactUsd, parseCard, signedPct, windowLabel } from './_lib/card';

export const config = { runtime: 'edge' };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export default function handler(req: Request): Response {
  const url = new URL(req.url);
  const input = parseCard(url.searchParams);
  const origin = url.origin;
  if (!input) return Response.redirect(origin + '/', 302);

  // Rebuild the query from parsed numbers only, so nothing else rides along.
  const q = new URLSearchParams({ d: String(input.days), r: input.you.toFixed(1) });
  for (const e of input.edges) if (e.pts !== null) q.set(e.id, e.pts.toFixed(1));
  // Swapped-in references ride along as their short codes; parseCard ignores any it doesn't know.
  for (const x of ['gx', 'bx', 'sx']) { const v = url.searchParams.get(x); if (v && /^[a-z]{2,6}$/.test(v)) q.set(x, v); }
  if (input.paperHandsUsd !== null) q.set('ph', String(Math.round(input.paperHandsUsd)));
  if (url.searchParams.get('t') === 'gold') q.set('t', 'gold');
  const image = `${origin}/api/card?${q}&v=3`;

  const won = input.edges.filter((e) => e.pts !== null && e.pts > 0).length;
  const counted = input.edges.filter((e) => e.pts !== null).length;
  const title = counted
    ? `${signedPct(input.you)} over ${windowLabel(input.days)}, ahead of ${won} of ${counted} references | Koku`
    : `${signedPct(input.you)} over ${windowLabel(input.days)} | Koku`;
  const refs = input.edges.map((e) => e.inSentence);
  let desc = `A Solana portfolio measured against ${refs.slice(0, -1).join(', ')} and ${refs[refs.length - 1]}.`;
  if (input.paperHandsUsd !== null && input.paperHandsUsd > 0) desc += ` Cost of selling early over 6 months: ${compactUsd(input.paperHandsUsd)}.`;
  desc += ' See yours on Koku.';

  const html = `<!doctype html><html><head><meta charset="utf-8">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Koku">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(image)}">
<meta http-equiv="refresh" content="0;url=${esc(origin + '/')}">
</head><body style="background:#0b0d10;color:#f4f5f0;font-family:system-ui;padding:40px">
<p><a style="color:#b9f46a" href="${esc(origin + '/')}">See your wallet in hindsight on Koku</a></p>
</body></html>`;
  return new Response(html, {
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, s-maxage=86400' },
  });
}
