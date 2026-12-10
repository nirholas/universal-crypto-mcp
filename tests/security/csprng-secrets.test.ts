import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Files that mint secrets: API keys, session tokens and ids, webhook secrets,
 * ENS commit secrets, CSP nonces and payment nonces. Files that keep Math.random
 * only for record ids or simulated latency are not listed. Every one must draw from a
 * CSPRNG, never Math.random, which is predictable from a handful of outputs.
 */
export const SECRET_MINTING_FILES = [
	'packages/automation/social/scripts/test-x402-payment.js',
	'packages/automation/sweep/src/api/middleware/auth.ts',
	'packages/defi/chain-tools/BNB-Chain-MCP/src/evm/modules/domains/tools.ts',
	'packages/defi/protocols/packages/data/crypto-data-aggregator/src/lib/auth.ts',
	'packages/defi/protocols/packages/generators/github-to-mcp/apps/vscode/src/webviews/ConversionPanel.ts',
	'packages/defi/protocols/packages/generators/github-to-mcp/apps/vscode/src/webviews/ToolDetailsPanel.ts',
	'packages/defi/protocols/packages/protocols/sperax-crypto-mcp/BNB-Chain-MCP/src/evm/modules/domains/tools.ts',
	'packages/defi/protocols/packages/social/xactions/scripts/test-x402-payment.js',
	'packages/defi/protocols/packages/wallets/sweep/src/api/middleware/auth.ts',
	'packages/defi/protocols/packages/web/lyra-web3-playground/src/services/community.ts',
	'packages/defi/protocols/packages/web/qr-payments/src/app/merchant/settings/page.tsx',
	'packages/defi/protocols/src/evm/modules/domains/tools.ts',
	'packages/generators/repo-to-mcp/apps/vscode/src/webviews/ConversionPanel.ts',
	'packages/generators/repo-to-mcp/apps/vscode/src/webviews/ToolDetailsPanel.ts',
	'packages/generators/web3-playground/src/services/community.ts',
	'packages/market-data/data-aggregator/src/lib/auth.ts',
	'packages/wallets/wallet-protocol/src/tools/index.ts',
	'src/evm/modules/domains/tools.ts',
	'website-unified/app/api/checkout/session/route.ts',
	'website-unified/components/marketplace/SubscriptionFlow.tsx',
	'packages/defi/protocols/packages/data/crypto-data-aggregator/src/app/api/premium/api-keys/route.ts',
	'packages/defi/protocols/packages/data/free-crypto-news/src/app/api/premium/api-keys/route.ts',
	'packages/defi/protocols/packages/data/free-crypto-news/src/app/api/keys/route.ts',
	'packages/market-data/data-aggregator/src/app/api/premium/api-keys/route.ts',
	'packages/market-data/news/src/app/api/premium/api-keys/route.ts',
	'packages/market-data/news/src/app/api/keys/route.ts',
	'packages/market-data/news/src/lib/oracle.ts',
	'packages/defi/protocols/packages/data/free-crypto-news/src/lib/oracle.ts',
];

const root = resolve(__dirname, '..', '..');

describe('secret-minting code uses a CSPRNG', () => {
	it.each(SECRET_MINTING_FILES)('%s does not call Math.random', (file) => {
		const source = readFileSync(resolve(root, file), 'utf8');
		expect(source).not.toMatch(/Math\.random\s*\(/);
	});
});
