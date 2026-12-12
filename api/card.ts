import { ImageResponse } from '@vercel/og';
import { cardTree, parseCard } from './_lib/card';

export const config = { runtime: 'edge' };

export default function handler(req: Request): Response {
  const url = new URL(req.url);
  const input = parseCard(url.searchParams);
  if (!input) return new Response('Missing r (your return in %).', { status: 400 });
  // Satori takes element objects; the type here is React's, so cast once.
  const tree = cardTree(input, url.host) as unknown as ConstructorParameters<typeof ImageResponse>[0];
  return new ImageResponse(tree, {
    width: 1200,
    height: 630,
    headers: { 'cache-control': 'public, max-age=3600, s-maxage=86400, immutable' },
  });
}
