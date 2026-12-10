/**
 * Quantum-resistant signatures for blockchain accounts.
 *
 * Real post-quantum signature schemes from @noble/post-quantum:
 * - ML-DSA-65 (FIPS 204, lattice based, formerly Dilithium)
 * - SLH-DSA-SHAKE-128s (FIPS 205, hash based, formerly SPHINCS+)
 * - Falcon-512 (lattice based, compact; NIST FN-DSA is still a draft)
 *
 * Keys come from the platform CSPRNG. Signatures are verified for real, and a
 * hybrid check requires a valid secp256k1 account signature AND a valid
 * post-quantum signature from the key registered for that account.
 *
 * Post-quantum signatures cannot be aggregated like BLS, so multi-party
 * approval is a threshold count of independently verified signatures.
 */

import { falcon512 } from '@noble/post-quantum/falcon.js';
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import { slh_dsa_shake_128s } from '@noble/post-quantum/slh-dsa.js';
import type { Address, Hex } from 'viem';
import {
  bytesToHex,
  concat,
  hexToBytes,
  isAddressEqual,
  numberToBytes,
  recoverMessageAddress,
  stringToBytes,
} from 'viem';

export enum SignatureScheme {
  /** ML-DSA-65, FIPS 204 (lattice based). */
  ML_DSA_65 = 'ml-dsa-65',
  /** SLH-DSA-SHAKE-128s, FIPS 205 (hash based, small signatures, slow signing). */
  SLH_DSA_SHAKE_128S = 'slh-dsa-shake-128s',
  /** Falcon-512 (lattice based, compact signatures; pre-standard). */
  FALCON_512 = 'falcon-512',
}

interface SchemeImpl {
  keygen(): { publicKey: Uint8Array; secretKey: Uint8Array };
  sign(message: Uint8Array, secretKey: Uint8Array): Uint8Array;
  verify(signature: Uint8Array, message: Uint8Array, publicKey: Uint8Array): boolean;
}

const SCHEMES: Record<SignatureScheme, SchemeImpl> = {
  [SignatureScheme.ML_DSA_65]: ml_dsa65,
  [SignatureScheme.SLH_DSA_SHAKE_128S]: slh_dsa_shake_128s,
  [SignatureScheme.FALCON_512]: falcon512,
};

/** Domain separation tag so these signatures cannot be replayed in another protocol. */
const DOMAIN_TAG = stringToBytes('universal-crypto-mcp/quantum-resistant/v1');

export interface QuantumKeyPair {
  publicKey: Hex;
  privateKey: Hex;
  scheme: SignatureScheme;
  generation: bigint;
}

export interface QuantumSignature {
  signature: Hex;
  scheme: SignatureScheme;
  publicKey: Hex;
  timestamp: bigint;
}

/** What actually gets signed: tag, scheme, 8-byte big-endian timestamp, message. */
function signedPayload(message: Hex, scheme: SignatureScheme, timestamp: bigint): Uint8Array {
  return concat([
    DOMAIN_TAG,
    stringToBytes(scheme),
    numberToBytes(timestamp, { size: 8 }),
    hexToBytes(message),
  ]);
}

/**
 * Verify a post-quantum signature. Returns false for any malformed input,
 * wrong scheme, wrong key length or invalid signature, never throws.
 * The public key inside the signature is only checked against
 * `expectedPublicKey` when one is given: pin the key you trust.
 */
export function verifyQuantumSignature(
  message: Hex,
  signature: QuantumSignature,
  expectedPublicKey?: Hex,
): boolean {
  try {
    const scheme = SCHEMES[signature.scheme];
    if (!scheme) return false;
    if (expectedPublicKey !== undefined && expectedPublicKey.toLowerCase() !== signature.publicKey.toLowerCase()) {
      return false;
    }
    return scheme.verify(
      hexToBytes(signature.signature),
      signedPayload(message, signature.scheme, signature.timestamp),
      hexToBytes(signature.publicKey),
    );
  } catch {
    return false;
  }
}

export class QuantumResistantWallet {
  private keyPairs: Map<Address, QuantumKeyPair> = new Map();
  private signatureHistory: QuantumSignature[] = [];

  /**
   * Generate a post-quantum key pair from the platform CSPRNG and register it
   * for the account address. Replaces any key pair already registered.
   */
  generateKeyPair(
    scheme: SignatureScheme = SignatureScheme.ML_DSA_65,
    address: Address,
  ): QuantumKeyPair {
    const impl = SCHEMES[scheme];
    if (!impl) throw new Error(`Unsupported signature scheme: ${scheme}`);

    const { publicKey, secretKey } = impl.keygen();
    const keyPair: QuantumKeyPair = {
      publicKey: bytesToHex(publicKey),
      privateKey: bytesToHex(secretKey),
      scheme,
      generation: 1n,
    };

    this.keyPairs.set(address, keyPair);
    return keyPair;
  }

  /** Sign a message with the post-quantum key registered for the address. */
  sign(message: Hex, address: Address, timestamp: bigint): QuantumSignature {
    const keyPair = this.keyPairs.get(address);
    if (!keyPair) throw new Error('Key pair not found');

    const signature: QuantumSignature = {
      signature: bytesToHex(
        SCHEMES[keyPair.scheme].sign(
          signedPayload(message, keyPair.scheme, timestamp),
          hexToBytes(keyPair.privateKey),
        ),
      ),
      scheme: keyPair.scheme,
      publicKey: keyPair.publicKey,
      timestamp,
    };

    this.signatureHistory.push(signature);
    return signature;
  }

  /**
   * Verify a post-quantum signature. Pass `expectedPublicKey` (or use
   * verifyHybrid, which pins the registered key) so a signature made with an
   * attacker's own key is not accepted.
   */
  verify(message: Hex, signature: QuantumSignature, expectedPublicKey?: Hex): boolean {
    return verifyQuantumSignature(message, signature, expectedPublicKey);
  }

  /**
   * Hybrid signing: pair an existing secp256k1 account signature (EIP-191
   * personal_sign over the raw message bytes) with a post-quantum signature.
   */
  hybridSign(
    message: Hex,
    address: Address,
    ecdsaSignature: Hex,
    timestamp: bigint,
  ): { ecdsa: Hex; quantum: QuantumSignature } {
    return {
      ecdsa: ecdsaSignature,
      quantum: this.sign(message, address, timestamp),
    };
  }

  /**
   * Verify a hybrid signature. Both must hold: the secp256k1 signature must
   * recover to `address`, and the post-quantum signature must verify under the
   * key registered for that same address.
   */
  async verifyHybrid(
    message: Hex,
    ecdsaSignature: Hex,
    quantumSignature: QuantumSignature,
    address: Address,
  ): Promise<boolean> {
    const registered = this.keyPairs.get(address);
    if (!registered) return false;
    if (!this.verify(message, quantumSignature, registered.publicKey)) return false;

    try {
      const signer = await recoverMessageAddress({
        message: { raw: message },
        signature: ecdsaSignature,
      });
      return isAddressEqual(signer, address);
    } catch {
      return false;
    }
  }

  /**
   * Threshold approval: true when at least `threshold` distinct trusted public
   * keys have a valid signature over the message. Each signature is verified
   * independently, a key is counted once, and unknown keys are ignored.
   */
  verifyThreshold(
    message: Hex,
    signatures: QuantumSignature[],
    trustedPublicKeys: Hex[],
    threshold: number,
  ): boolean {
    if (!Number.isInteger(threshold) || threshold < 1) {
      throw new Error('threshold must be a positive integer');
    }
    const trusted = new Set(trustedPublicKeys.map((key) => key.toLowerCase()));
    const approved = new Set<string>();

    for (const signature of signatures) {
      const key = signature.publicKey.toLowerCase();
      if (!trusted.has(key) || approved.has(key)) continue;
      if (this.verify(message, signature, signature.publicKey)) approved.add(key);
    }

    return approved.size >= threshold;
  }

  /** Replace the key pair for an address with a fresh one, keeping its scheme. */
  rotateKey(address: Address): QuantumKeyPair {
    const oldKeyPair = this.keyPairs.get(address);
    if (!oldKeyPair) throw new Error('No existing key pair');

    const newKeyPair = this.generateKeyPair(oldKeyPair.scheme, address);
    newKeyPair.generation = oldKeyPair.generation + 1n;

    return newKeyPair;
  }

  getKeyPair(address: Address): QuantumKeyPair | undefined {
    return this.keyPairs.get(address);
  }

  getSignatureHistory(): QuantumSignature[] {
    return this.signatureHistory;
  }
}

export default QuantumResistantWallet;
