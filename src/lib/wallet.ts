// Minimal Phantom (and other injected Solana wallets that follow the same
// interface) connection. Koku asks for the public key and, to sign in, one
// signature over a plain-text message (see auth.ts). It never requests a
// transaction.

interface InjectedSolana {
  isPhantom?: boolean;
  connect(): Promise<{ publicKey: { toString(): string } }>;
  disconnect?(): Promise<void>;
}

declare global {
  interface Window {
    phantom?: { solana?: InjectedSolana };
    solana?: InjectedSolana;
  }
}

export function injectedWallet(): InjectedSolana | null {
  return window.phantom?.solana ?? window.solana ?? null;
}

export async function connectWallet(): Promise<string> {
  const wallet = injectedWallet();
  if (!wallet) {
    window.open('https://phantom.com/download', '_blank', 'noopener');
    throw new Error('No Solana wallet found in this browser. Install Phantom, or paste an address instead.');
  }
  const { publicKey } = await wallet.connect();
  return publicKey.toString();
}

export async function disconnectWallet(): Promise<void> {
  await injectedWallet()?.disconnect?.().catch(() => undefined);
}

export const isSolanaAddress = (s: string) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s.trim());

// A busy public trading wallet, so the demo shows every feature. Override with VITE_DEMO_ADDRESS.
export const DEMO_ADDRESS = (import.meta.env.VITE_DEMO_ADDRESS as string | undefined)?.trim() || 'FHpcNSe6tb2n15bAdq4BkeYWGyZKFD7yLYrH92ng7wCT';
