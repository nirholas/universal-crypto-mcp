import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { decrypt, encrypt } from '../api/utils/security.js';

function legacyCbcEncrypt(text) {
  const key = crypto.createHash('sha256').update(process.env.JWT_SECRET || 'xactions-default-key').digest();
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
  return `${iv.toString('hex')}:${cipher.update(text, 'utf8', 'hex') + cipher.final('hex')}`;
}

describe('session encryption', () => {
  it('round-trips through AES-256-GCM with a 12-byte IV and a 16-byte tag', () => {
    const sealed = encrypt('auth_token=abc123');
    const [prefix, iv, tag] = sealed.split(':');
    expect(prefix).toBe('gcm');
    expect(iv).toHaveLength(24);
    expect(tag).toHaveLength(32);
    expect(decrypt(sealed)).toBe('auth_token=abc123');
  });

  it('uses a fresh IV for every call', () => {
    expect(encrypt('same')).not.toBe(encrypt('same'));
  });

  it('rejects a tampered ciphertext instead of returning garbage', () => {
    const [prefix, iv, tag, data] = encrypt('auth_token=abc123').split(':');
    const flipped = (parseInt(data.slice(0, 2), 16) ^ 1).toString(16).padStart(2, '0') + data.slice(2);
    expect(decrypt([prefix, iv, tag, flipped].join(':'))).toBeNull();
  });

  it('rejects a tampered auth tag', () => {
    const [prefix, iv, tag, data] = encrypt('auth_token=abc123').split(':');
    const badTag = (parseInt(tag.slice(0, 2), 16) ^ 1).toString(16).padStart(2, '0') + tag.slice(2);
    expect(decrypt([prefix, iv, badTag, data].join(':'))).toBeNull();
  });

  it('still reads values written by the legacy AES-256-CBC format', () => {
    expect(decrypt(legacyCbcEncrypt('legacy-cookie'))).toBe('legacy-cookie');
  });

  it('returns null for empty or malformed input', () => {
    expect(encrypt('')).toBeNull();
    expect(decrypt('')).toBeNull();
    expect(decrypt('not-a-ciphertext')).toBeNull();
  });
});
