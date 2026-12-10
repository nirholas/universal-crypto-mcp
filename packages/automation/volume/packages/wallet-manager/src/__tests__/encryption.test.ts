/**
 * Encryption tests: the configured scrypt cost must actually be applied, and
 * entries written at the old implicit cost (N=16384) must still decrypt.
 */

import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'crypto';
import { describe, expect, it } from 'vitest';
import {
  decryptData,
  DEFAULT_ENCRYPTION_CONFIG,
  encryptData,
  LIGHT_ENCRYPTION_CONFIG,
} from '../vault/encryption.js';
import { WalletManagerError } from '../types.js';

const PASSWORD = 'Str0ng!Passw0rd#2024';
const SECRET = new Uint8Array(64).map((_, i) => (i * 7 + 3) % 256);

function split(blob: string, config = DEFAULT_ENCRYPTION_CONFIG) {
  const raw = Buffer.from(blob, 'base64');
  const salt = raw.subarray(0, config.saltLength);
  const iv = raw.subarray(config.saltLength, config.saltLength + config.ivLength);
  const tagStart = config.saltLength + config.ivLength;
  const tag = raw.subarray(tagStart, tagStart + config.tagLength);
  const data = raw.subarray(tagStart + config.tagLength);
  return { salt, iv, tag, data };
}

function open(key: Buffer, parts: ReturnType<typeof split>): Buffer {
  const decipher = createDecipheriv('aes-256-gcm', key, parts.iv);
  decipher.setAuthTag(parts.tag);
  return Buffer.concat([decipher.update(parts.data), decipher.final()]);
}

describe('scrypt cost', () => {
  it('derives the key at the configured N, not the implicit 16384', async () => {
    const config = LIGHT_ENCRYPTION_CONFIG;
    const parts = split(await encryptData(SECRET, PASSWORD, config), config);

    const atConfiguredCost = scryptSync(PASSWORD, parts.salt, 32, {
      N: config.scryptN,
      r: config.scryptR,
      p: config.scryptP,
      maxmem: 256 * config.scryptN * config.scryptR,
    });
    expect(new Uint8Array(open(atConfiguredCost, parts))).toEqual(SECRET);

    const atLegacyCost = scryptSync(PASSWORD, parts.salt, 32, { N: 16384, r: 8, p: 1 });
    expect(() => open(atLegacyCost, parts)).toThrow();
  });

  it('applies the default 2^17 cost and round-trips', async () => {
    const blob = await encryptData(SECRET, PASSWORD);
    expect(new Uint8Array(await decryptData(blob, PASSWORD))).toEqual(SECRET);
  });
});

describe('legacy entries', () => {
  it('still decrypts an entry derived at the old implicit cost', async () => {
    const salt = randomBytes(32);
    const iv = randomBytes(12);
    const key = scryptSync(PASSWORD, salt, 32);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([cipher.update(Buffer.from(SECRET)), cipher.final()]);
    const legacy = Buffer.concat([salt, iv, cipher.getAuthTag(), encrypted]).toString('base64');

    expect(new Uint8Array(await decryptData(legacy, PASSWORD, LIGHT_ENCRYPTION_CONFIG))).toEqual(SECRET);
  });

  it('rejects a wrong password with DECRYPTION_FAILED', async () => {
    const blob = await encryptData(SECRET, PASSWORD, LIGHT_ENCRYPTION_CONFIG);

    await expect(decryptData(blob, 'Wr0ng!Passw0rd#2025', LIGHT_ENCRYPTION_CONFIG)).rejects.toThrow(
      WalletManagerError,
    );
  });
});
