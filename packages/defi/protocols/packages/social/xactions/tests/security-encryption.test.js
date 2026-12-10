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

describe('missing JWT_SECRET', () => {
  function withEnv(env, fn) {
    const saved = { NODE_ENV: process.env.NODE_ENV, JWT_SECRET: process.env.JWT_SECRET };
    for (const [key, value] of Object.entries(env)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    try {
      return fn();
    } finally {
      for (const [key, value] of Object.entries(saved)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  }

  it('refuses to encrypt with the built-in development key in production', () => {
    withEnv({ NODE_ENV: 'production', JWT_SECRET: undefined }, () => {
      expect(() => encrypt('auth_token=abc123')).toThrow('JWT_SECRET must be set in production');
    });
  });

  it('still works without configuration outside production', () => {
    withEnv({ NODE_ENV: 'development', JWT_SECRET: undefined }, () => {
      expect(decrypt(encrypt('dev-cookie'))).toBe('dev-cookie');
    });
  });

  it('encrypts in production when JWT_SECRET is set', () => {
    withEnv({ NODE_ENV: 'production', JWT_SECRET: 'a-long-random-production-secret-value' }, () => {
      expect(decrypt(encrypt('prod-cookie'))).toBe('prod-cookie');
    });
  });
});
