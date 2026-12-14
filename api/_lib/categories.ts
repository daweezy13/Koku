// Sorts a coin into one broad type from the category names Coingecko gives it.
// Checked in order, so a privacy coin that is also a layer 1 reads as Privacy,
// and an AI agent coin that is also a meme reads as AI.

export type CoinType = 'stable' | 'lst' | 'ai' | 'meme' | 'privacy' | 'l2' | 'l1' | 'rwa' | 'gaming' | 'defi' | 'infra' | 'other';

export const COIN_TYPES: Record<CoinType, { tag: string; label: string }> = {
  stable: { tag: 'Stable', label: 'Stablecoins' },
  lst: { tag: 'LST', label: 'Liquid staking' },
  ai: { tag: 'AI', label: 'AI & agents' },
  meme: { tag: 'Meme', label: 'Memecoins' },
  privacy: { tag: 'Privacy', label: 'Privacy' },
  l2: { tag: 'L2', label: 'Layer 2' },
  l1: { tag: 'L1', label: 'Layer 1' },
  rwa: { tag: 'RWA', label: 'Real-world assets' },
  gaming: { tag: 'Gaming', label: 'Gaming' },
  defi: { tag: 'DeFi', label: 'DeFi' },
  infra: { tag: 'Infra', label: 'Infrastructure' },
  other: { tag: 'Other', label: 'Other' },
};

const RULES: [CoinType, RegExp][] = [
  ['stable', /stablecoin/i],
  ['lst', /liquid (re)?staking|restaking/i],
  ['ai', /\bai\b|artificial intelligence|agent/i],
  ['meme', /meme|pump\.?\s?fun|bonk|moonshot|dog-themed|cat-themed|frog-themed/i],
  ['privacy', /privacy/i],
  ['l2', /layer 2|\bl2\b|rollup/i],
  ['l1', /layer 1|\bl1\b|smart contract platform/i],
  ['rwa', /real world asset|\brwa\b|tokenized (gold|stock|treasur|commodit)/i],
  ['gaming', /gaming|gamefi|play to earn|metaverse/i],
  ['defi', /defi|decentralized (exchange|finance)|\bdex\b|lending|yield|perpetual|derivative|launchpad|liquidity/i],
  ['infra', /infrastructure|oracle|interoperab|storage|depin|\bwallets?\b|zero knowledge|\bzk\b/i],
];

export function coinType(categories: string[]): CoinType {
  for (const [type, re] of RULES) if (categories.some((c) => re.test(c))) return type;
  return 'other';
}
