import { describe, expect, it } from 'vitest';
import { ed25519 } from '@noble/curves/ed25519';
import { base58Decode, signInMessage, verifySignIn } from './auth';

const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function base58Encode(bytes: Uint8Array): string {
  let n = BigInt('0x' + (Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('') || '0'));
  let out = '';
  while (n > 0n) { out = ALPHABET[Number(n % 58n)] + out; n /= 58n; }
  for (const b of bytes) { if (b === 0) out = '1' + out; else break; }
  return out;
}

describe('wallet sign-in', () => {
  it('decodes a Solana address to 32 bytes', () => {
    expect(base58Decode('FHpcNSe6tb2n15bAdq4BkeYWGyZKFD7yLYrH92ng7wCT')).toHaveLength(32);
    expect(base58Decode('11111111111111111111111111111111')).toEqual(new Uint8Array(32));
  });

  it('accepts the owner’s signature and rejects anything else', () => {
    const priv = ed25519.utils.randomPrivateKey();
    const address = base58Encode(ed25519.getPublicKey(priv));
    const msg = signInMessage(address, 'koku.test', 'abc', '2026-12-13T00:00:00.000Z');
    const sig = ed25519.sign(new TextEncoder().encode(msg), priv);
    expect(verifySignIn(address, msg, sig)).toBe(true);
    expect(verifySignIn(address, msg.replace('abc', 'abd'), sig)).toBe(false);
    const other = base58Encode(ed25519.getPublicKey(ed25519.utils.randomPrivateKey()));
    expect(verifySignIn(other, msg, sig)).toBe(false);
    expect(verifySignIn(address, msg, sig.slice(0, 10))).toBe(false);
  });

  it('says plainly that signing moves nothing', () => {
    expect(signInMessage('X', 'h', 'n', 't')).toContain('sends no transaction');
  });
});
