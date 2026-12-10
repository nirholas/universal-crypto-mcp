/**
 * Azure Managed HSM adapter tests
 *
 * The Azure SDK is replaced by an in-memory HSM that performs real AES-256-GCM
 * with node:crypto, so the adapter's key spec and envelope format are exercised
 * end to end without a cloud account.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const hsm = vi.hoisted(() => ({
  keys: new Map<string, Buffer>(),
  created: [] as Array<{ name: string; options: Record<string, unknown> }>,
  algorithms: [] as string[],
}));

vi.mock('@azure/identity', () => ({
  DefaultAzureCredential: class {},
}));

vi.mock('@azure/keyvault-keys', () => {
  class KeyClient {
    async createOctKey(name: string, options: Record<string, unknown>) {
      hsm.created.push({ name, options });
      hsm.keys.set(name, randomBytes(32));
      return { name };
    }
    async getKey(name: string) {
      return { name };
    }
  }
  class CryptographyClient {
    constructor(private readonly key: { name: string }) {}
    async encrypt(params: { algorithm: string; plaintext: Uint8Array }) {
      hsm.algorithms.push(params.algorithm);
      const iv = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', hsm.keys.get(this.key.name)!, iv);
      const result = Buffer.concat([cipher.update(params.plaintext), cipher.final()]);
      return { result, iv, authenticationTag: cipher.getAuthTag() };
    }
    async decrypt(params: {
      algorithm: string;
      ciphertext: Uint8Array;
      iv: Uint8Array;
      authenticationTag: Uint8Array;
    }) {
      hsm.algorithms.push(params.algorithm);
      const decipher = createDecipheriv('aes-256-gcm', hsm.keys.get(this.key.name)!, params.iv);
      decipher.setAuthTag(params.authenticationTag);
      return { result: Buffer.concat([decipher.update(params.ciphertext), decipher.final()]) };
    }
  }
  return { KeyClient, CryptographyClient };
});

import { AzureKeyVaultAdapter } from '../vault/hsm-adapter.js';

const config = {
  enabled: true,
  provider: 'azure-keyvault' as const,
  endpoint: 'https://wallets.managedhsm.azure.net',
};

describe('AzureKeyVaultAdapter', () => {
  beforeEach(() => {
    hsm.keys.clear();
    hsm.created.length = 0;
    hsm.algorithms.length = 0;
  });

  it('creates an HSM-backed AES-256 key, never an RSA key', async () => {
    const adapter = new AzureKeyVaultAdapter(config);
    await adapter.initialize();
    await adapter.generateKey('wallet-1');

    expect(hsm.created).toHaveLength(1);
    expect(hsm.created[0].options).toMatchObject({ keySize: 256, hsm: true });
  });

  it('round-trips wallet material through AES-256-GCM', async () => {
    const adapter = new AzureKeyVaultAdapter(config);
    await adapter.initialize();
    await adapter.generateKey('wallet-1');

    const secret = randomBytes(64);
    const sealed = await adapter.encrypt(secret, 'wallet-1');
    expect(sealed.length).toBe(12 + 16 + secret.length);

    const opened = await adapter.decrypt(sealed, 'wallet-1');
    expect(Buffer.from(opened).equals(secret)).toBe(true);
    expect(hsm.algorithms).toEqual(['A256GCM', 'A256GCM']);
  });

  it('rejects a tampered envelope', async () => {
    const adapter = new AzureKeyVaultAdapter(config);
    await adapter.initialize();
    await adapter.generateKey('wallet-1');

    const sealed = await adapter.encrypt(randomBytes(32), 'wallet-1');
    sealed[sealed.length - 1] ^= 0xff;
    await expect(adapter.decrypt(sealed, 'wallet-1')).rejects.toThrow(/decryption failed/);
  });

  it('refuses to start without a Managed HSM endpoint', async () => {
    const adapter = new AzureKeyVaultAdapter({ enabled: true, provider: 'azure-keyvault' });
    await expect(adapter.initialize()).rejects.toThrow(/Managed HSM endpoint/);
  });
});
