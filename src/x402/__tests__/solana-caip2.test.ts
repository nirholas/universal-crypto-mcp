/**
 * Solana networks must use the genesis-hash CAIP-2 identifiers that x402
 * servers and facilitators put in payment requirements. A short form such as
 * "solana:mainnet" registers the SVM scheme under a network no server asks
 * for, so Solana payments never match.
 */
import { describe, expect, it } from 'vitest';
import { SOLANA_DEVNET_CAIP2, SOLANA_MAINNET_CAIP2 } from '@x402/svm';
import { SUPPORTED_CHAINS, getChainFromCaip2 } from '../config.js';
import { LYRA_NETWORKS } from '../../modules/lyra-ecosystem/constants.js';

describe('Solana CAIP-2 identifiers', () => {
  it('x402 config uses the canonical mainnet and devnet identifiers', () => {
    expect(SUPPORTED_CHAINS['solana-mainnet'].caip2).toBe(SOLANA_MAINNET_CAIP2);
    expect(SUPPORTED_CHAINS['solana-devnet'].caip2).toBe(SOLANA_DEVNET_CAIP2);
  });

  it('resolves a payment requirement network back to the Solana chain', () => {
    expect(getChainFromCaip2(SOLANA_MAINNET_CAIP2)).toBe('solana-mainnet');
    expect(getChainFromCaip2(SOLANA_DEVNET_CAIP2)).toBe('solana-devnet');
  });

  it('Lyra ecosystem networks use the same identifiers', () => {
    expect(LYRA_NETWORKS['solana-mainnet'].caip2).toBe(SOLANA_MAINNET_CAIP2);
    expect(LYRA_NETWORKS['solana-devnet'].caip2).toBe(SOLANA_DEVNET_CAIP2);
  });
});
