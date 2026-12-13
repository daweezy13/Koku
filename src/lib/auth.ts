// Wallet sign-in. Koku asks the wallet to sign a short plain-text message,
// then checks the signature in the browser. Signing is free: it sends no
// transaction and can't move funds. A wallet that passes is remembered in
// this browser only, so the person isn't asked again on this device.
import { useCallback, useEffect, useState } from 'react';
import { ed25519 } from '@noble/curves/ed25519';
import { DEMO_ADDRESS, injectedWallet, isSolanaAddress } from './wallet';

const KEY = 'koku.verified.v1';
const EVENT = 'koku:verified';
const MAX_VERIFIED = 20;

export interface Verified { address: string; at: number }

const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

/** Base58 (Bitcoin alphabet) to bytes; throws on a character outside the alphabet. */
export function base58Decode(s: string): Uint8Array {
  const bytes: number[] = [];
  for (const ch of s) {
    let carry = ALPHABET.indexOf(ch);
    if (carry < 0) throw new Error('Not base58');
    for (let i = 0; i < bytes.length; i++) {
      carry += bytes[i] * 58;
      bytes[i] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) { bytes.push(carry & 0xff); carry >>= 8; }
  }
  for (const ch of s) { if (ch === '1') bytes.push(0); else break; }
  return Uint8Array.from(bytes.reverse());
}

export function signInMessage(address: string, host: string, nonce: string, issuedAt: string): string {
  return [
    `${host} wants you to sign in to Koku with your Solana account:`,
    address,
    '',
    'This proves the wallet is yours. Signing is free: it sends no transaction and can’t move funds.',
    '',
    `Nonce: ${nonce}`,
    `Issued At: ${issuedAt}`,
  ].join('\n');
}

/** True when `signature` is `address`'s ed25519 signature over `message`. */
export function verifySignIn(address: string, message: string, signature: Uint8Array): boolean {
  try {
    const pub = base58Decode(address);
    if (pub.length !== 32 || signature.length !== 64) return false;
    return ed25519.verify(signature, new TextEncoder().encode(message), pub);
  } catch {
    return false;
  }
}

function load(): Verified[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(raw)
      ? raw.filter((v) => v && isSolanaAddress(String(v.address)) && typeof v.at === 'number').slice(0, MAX_VERIFIED)
      : [];
  } catch { return []; }
}

function store(list: Verified[]) {
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX_VERIFIED))); } catch { /* storage blocked: this visit only */ }
  window.dispatchEvent(new Event(EVENT));
}

export const isVerified = (address: string) => load().some((v) => v.address === address);
/** The demo wallet is open to everyone; any other wallet needs a sign-in on this device. */
export const canOpen = (address: string) => address === DEMO_ADDRESS || isVerified(address);
export function markVerified(address: string) { store([{ address, at: Date.now() }, ...load().filter((v) => v.address !== address)]); }
export function signOut(address?: string) { store(address ? load().filter((v) => v.address !== address) : []); }

export function useVerified(): Verified[] {
  const [list, setList] = useState<Verified[]>(() => load());
  useEffect(() => {
    const sync = () => setList(load());
    window.addEventListener(EVENT, sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener(EVENT, sync); window.removeEventListener('storage', sync); };
  }, []);
  return list;
}

interface SigningWallet {
  connect(): Promise<{ publicKey: { toString(): string } }>;
  signMessage?(message: Uint8Array, display?: 'utf8' | 'hex'): Promise<{ signature: Uint8Array } | Uint8Array>;
}

/**
 * Connect the browser wallet and ask it to sign the sign-in message.
 * With `expected`, the wallet must be on that account. Returns the address.
 */
export async function signInWithWallet(expected?: string): Promise<string> {
  const wallet = injectedWallet() as SigningWallet | null;
  if (!wallet) {
    window.open('https://phantom.com/download', '_blank', 'noopener');
    throw new Error('No Solana wallet found in this browser. Install Phantom, or try the demo wallet.');
  }
  const { publicKey } = await wallet.connect();
  const address = publicKey.toString();
  if (expected && address !== expected) {
    throw new Error(`Your wallet is on ${address.slice(0, 4)}…${address.slice(-4)}. Switch to ${expected.slice(0, 4)}…${expected.slice(-4)} in your wallet and try again.`);
  }
  if (!wallet.signMessage) throw new Error('This wallet can’t sign messages. Try Phantom.');
  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
  const message = signInMessage(address, window.location.host, nonce, new Date().toISOString());
  let out: { signature: Uint8Array } | Uint8Array;
  try {
    out = await wallet.signMessage(new TextEncoder().encode(message), 'utf8');
  } catch {
    throw new Error('Sign-in was cancelled in the wallet.');
  }
  const signature = out instanceof Uint8Array ? out : Uint8Array.from(out.signature);
  if (!verifySignIn(address, message, signature)) throw new Error('That signature didn’t check out, so the wallet wasn’t signed in.');
  markVerified(address);
  return address;
}

/** Small hook for buttons: run the sign-in and keep its busy and error state. */
export function useSignIn(onDone: (address: string) => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(async (expected?: string) => {
    setError(null); setBusy(true);
    try { onDone(await signInWithWallet(expected)); } catch (e) { setError(e instanceof Error ? e.message : 'Could not sign in.'); } finally { setBusy(false); }
  }, [onDone]);
  return { run, busy, error, clear: () => setError(null) };
}
