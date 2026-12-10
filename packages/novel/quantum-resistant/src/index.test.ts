import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import type { Hex } from 'viem';
import { describe, expect, it } from 'vitest';
import { QuantumResistantWallet, SignatureScheme, verifyQuantumSignature } from './index.js';

const account = privateKeyToAccount(generatePrivateKey());
const message: Hex = '0xdeadbeefcafe';
const SCHEME_LIST = Object.values(SignatureScheme);

describe.each(SCHEME_LIST)('%s', (scheme) => {
  it('signs and verifies, and rejects a different message', () => {
    const wallet = new QuantumResistantWallet();
    wallet.generateKeyPair(scheme, account.address);
    const signature = wallet.sign(message, account.address, 1700000000n);

    expect(signature.scheme).toBe(scheme);
    expect(wallet.verify(message, signature)).toBe(true);
    expect(wallet.verify('0xdeadbeefcaff', signature)).toBe(false);
  });

  it('rejects a tampered signature and a changed timestamp', () => {
    const wallet = new QuantumResistantWallet();
    wallet.generateKeyPair(scheme, account.address);
    const signature = wallet.sign(message, account.address, 5n);

    const flipped = (parseInt(signature.signature.slice(-2), 16) ^ 1).toString(16).padStart(2, '0');
    const tampered = { ...signature, signature: `${signature.signature.slice(0, -2)}${flipped}` as Hex };
    expect(wallet.verify(message, tampered)).toBe(false);
    expect(wallet.verify(message, { ...signature, timestamp: 6n })).toBe(false);
  });
}, 60_000);

describe('key generation', () => {
  it('draws a different key pair on every call, not one derived from the address', () => {
    const wallet = new QuantumResistantWallet();
    const first = wallet.generateKeyPair(SignatureScheme.ML_DSA_65, account.address);
    const second = wallet.generateKeyPair(SignatureScheme.ML_DSA_65, account.address);

    expect(second.privateKey).not.toBe(first.privateKey);
    expect(second.publicKey).not.toBe(first.publicKey);
  });

  it('produces FIPS 204 ML-DSA-65 sizes', () => {
    const wallet = new QuantumResistantWallet();
    const keyPair = wallet.generateKeyPair(SignatureScheme.ML_DSA_65, account.address);
    const signature = wallet.sign(message, account.address, 1n);

    expect((keyPair.publicKey.length - 2) / 2).toBe(1952);
    expect((keyPair.privateKey.length - 2) / 2).toBe(4032);
    expect((signature.signature.length - 2) / 2).toBe(3309);
  });

  it('rotates to a fresh key and bumps the generation', () => {
    const wallet = new QuantumResistantWallet();
    const original = wallet.generateKeyPair(SignatureScheme.ML_DSA_65, account.address);
    const rotated = wallet.rotateKey(account.address);

    expect(rotated.publicKey).not.toBe(original.publicKey);
    expect(rotated.generation).toBe(original.generation + 1n);
    expect(wallet.getKeyPair(account.address)?.publicKey).toBe(rotated.publicKey);
  });
});

describe('verification pins the key', () => {
  it('rejects a valid signature made with someone else key when the expected key is given', () => {
    const victim = new QuantumResistantWallet();
    const victimKey = victim.generateKeyPair(SignatureScheme.ML_DSA_65, account.address);
    const attacker = new QuantumResistantWallet();
    attacker.generateKeyPair(SignatureScheme.ML_DSA_65, account.address);
    const forged = attacker.sign(message, account.address, 1n);

    expect(verifyQuantumSignature(message, forged)).toBe(true);
    expect(verifyQuantumSignature(message, forged, victimKey.publicKey)).toBe(false);
  });

  it('returns false instead of throwing on malformed input', () => {
    expect(
      verifyQuantumSignature(message, {
        signature: '0x1234',
        scheme: SignatureScheme.ML_DSA_65,
        publicKey: '0x5678',
        timestamp: 1n,
      }),
    ).toBe(false);
  });
});

describe('hybrid verification', () => {
  it('accepts a valid secp256k1 signature plus a valid post-quantum signature', async () => {
    const wallet = new QuantumResistantWallet();
    wallet.generateKeyPair(SignatureScheme.ML_DSA_65, account.address);
    const ecdsa = await account.signMessage({ message: { raw: message } });
    const { quantum } = wallet.hybridSign(message, account.address, ecdsa, 10n);

    expect(await wallet.verifyHybrid(message, ecdsa, quantum, account.address)).toBe(true);
  });

  it('rejects a signature from a different account, which the old length check accepted', async () => {
    const wallet = new QuantumResistantWallet();
    wallet.generateKeyPair(SignatureScheme.ML_DSA_65, account.address);
    const other = privateKeyToAccount(generatePrivateKey());
    const otherEcdsa = await other.signMessage({ message: { raw: message } });
    const { quantum } = wallet.hybridSign(message, account.address, otherEcdsa, 10n);

    expect(await wallet.verifyHybrid(message, otherEcdsa, quantum, account.address)).toBe(false);
    expect(await wallet.verifyHybrid(message, '0x01', quantum, account.address)).toBe(false);
  });

  it('rejects a post-quantum signature made with an unregistered key', async () => {
    const wallet = new QuantumResistantWallet();
    wallet.generateKeyPair(SignatureScheme.ML_DSA_65, account.address);
    const ecdsa = await account.signMessage({ message: { raw: message } });
    const attacker = new QuantumResistantWallet();
    attacker.generateKeyPair(SignatureScheme.ML_DSA_65, account.address);
    const { quantum } = attacker.hybridSign(message, account.address, ecdsa, 10n);

    expect(await wallet.verifyHybrid(message, ecdsa, quantum, account.address)).toBe(false);
  });
});

describe('threshold approval', () => {
  it('counts each trusted signer once and ignores unknown or invalid signatures', () => {
    const signers = [0, 1, 2].map(() => {
      const wallet = new QuantumResistantWallet();
      const keyPair = wallet.generateKeyPair(SignatureScheme.ML_DSA_65, account.address);
      return { keyPair, signature: wallet.sign(message, account.address, 1n) };
    });
    const trusted = signers.slice(0, 2).map((signer) => signer.keyPair.publicKey);
    const verifier = new QuantumResistantWallet();

    expect(verifier.verifyThreshold(message, [signers[0].signature], trusted, 2)).toBe(false);
    expect(
      verifier.verifyThreshold(message, [signers[0].signature, signers[0].signature], trusted, 2),
    ).toBe(false);
    expect(
      verifier.verifyThreshold(message, [signers[0].signature, signers[2].signature], trusted, 2),
    ).toBe(false);
    expect(
      verifier.verifyThreshold(message, [signers[0].signature, signers[1].signature], trusted, 2),
    ).toBe(true);
    expect(() => verifier.verifyThreshold(message, [], trusted, 0)).toThrow();
  });
});
