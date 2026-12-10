import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Signing and encryption secrets must not fall back to a literal committed in
 * this repository: anyone can read it and forge tokens or decrypt vault data.
 * Each file below once did `process.env.X || '<literal>'`.
 */
const FORMER_DEFAULTS: Record<string, string[]> = {
  'packages/api-gateway/src/index.ts': ["JWT_SECRET || 'secret'"],
  'packages/crypto-service/src/index.ts': ["JWT_SECRET || 'your-secret-key'"],
  'packages/defi/protocols/src/hosting/auth.ts': ['agenti-mcp-hosting-secret-change-in-production'],
  'packages/defi/protocols/packages/web/qr-payments/src/lib/auth.ts': [
    'agenti-mcp-hosting-secret-key-change-in-production',
  ],
  'packages/defi/protocols/packages/web/qr-payments/src/app/api/auth/me/route.ts': [
    'agenti-jwt-secret-change-in-production',
  ],
  'packages/defi/protocols/packages/web/qr-payments/src/app/api/auth/signin/route.ts': [
    'agenti-jwt-secret-change-in-production',
  ],
  'packages/defi/protocols/packages/web/qr-payments/src/app/api/auth/signup/route.ts': [
    'agenti-jwt-secret-change-in-production',
  ],
  'packages/market-data/data-aggregator/src/lib/auth.ts': ['your-secret-key-min-32-chars-long!'],
  'packages/defi/protocols/packages/data/crypto-data-aggregator/src/lib/auth.ts': [
    'your-secret-key-min-32-chars-long!',
  ],
  'packages/automation/volume/packages/mcp-server/src/tools/handlers/wallet-handlers.ts': [
    'default-key-change-in-production',
  ],
};

const root = resolve(__dirname, '..', '..');

describe('no committed fallback secrets', () => {
  for (const [file, literals] of Object.entries(FORMER_DEFAULTS)) {
    it(`${file} has no literal default secret`, () => {
      const source = readFileSync(resolve(root, file), 'utf8');
      for (const literal of literals) {
        expect(source).not.toContain(literal);
      }
    });
  }
});
