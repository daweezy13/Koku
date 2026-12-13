import { ImageResponse } from '@vercel/og';
import { cardText, cardTree, loadCardFonts, parseCard } from './_lib/card';

export const config = { runtime: 'edge' };

export default async function handler(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const input = parseCard(url.searchParams);
  if (!input) return new Response('Missing r (your return in %).', { status: 400 });
  // Satori takes element objects; the type here is React's, so cast once.
  const theme = url.searchParams.get('t') === 'gold' ? 'gold' : 'night';
  const tree = cardTree(input, url.host, theme) as unknown as ConstructorParameters<typeof ImageResponse>[0];
  const fonts = await loadCardFonts(cardText(input, url.host));
  return new ImageResponse(tree, {
    width: 1200,
    ...(fonts.length ? { fonts } : {}),
    height: 630,
    headers: { 'cache-control': 'public, max-age=3600, s-maxage=86400, immutable' },
  });
}
