# Security Policy

## Overview

universal-crypto-mcp: Universal MCP server for AI agents to interact with any* blockchain via natural language and plugins. Supports swaps, bridges, gas, staking, lending, and more across Ethereum, Arbitrum, Base, Polygon, BSC, and testnets. 

## Reporting a Vulnerability

If you discover a security issue, please report it responsibly:

1. **Do NOT** open a public issue
2. Email the maintainer or open a private security advisory on GitHub
3. Include steps to reproduce the vulnerability
4. Allow reasonable time for a fix before disclosure

## Supported Versions

| Version | Supported |
|---------|-----------|
| latest  | ✅        |

<!-- pq-crypto:start -->
## Cryptography and post-quantum readiness

Reviewed 2026-12-10 against NIST FIPS 203 (ML-KEM), FIPS 204 (ML-DSA) and FIPS 205 (SLH-DSA), NIST IR 8547 and NSA CNSA 2.0.

| Area | What this repository uses | Quantum status |
|---|---|---|
| Transport (Node.js) | TLS comes from the OpenSSL bundled with Node. `engines.node` is `^22.20.0 \|\| >=24.5.0`; the service Dockerfiles use `node:24-alpine` and the hub image uses `node:24-trixie-slim`. | Node 22.20+ and 24.5+ bundle OpenSSL 3.5, which offers the hybrid X25519MLKEM768 key exchange (X25519 plus ML-KEM-768, FIPS 203) by default. Node 18 and 20 are end of life and bundle OpenSSL 3.0, which cannot negotiate it. |
| Transport (Go) | `crypto/tls` from the Go toolchain, in the x402 gin middleware, the facilitator and client examples and the SDKs. The `go.mod` files declare Go 1.24 to 1.26. | Go 1.24 and later enable X25519MLKEM768 by default. The gin test suites verify the server certificate against the test CA instead of skipping verification. |
| Transport (Python) | Python's `ssl` module uses the OpenSSL it was built against. The Python service images use `python:3.11-slim` and `python:3.12-slim`, which are Debian trixie, and the prices service is pinned to `python3.12-trixie-slim`. | X25519MLKEM768 needs OpenSSL 3.5, which trixie ships. The prices and hub images were moved off bookworm (OpenSSL 3.0, no ML-KEM). |
| Transport (Rust) | TLS from the crates in the Rust SDKs (`Cargo.toml` under the news SDKs and the Solana wallet toolkit). | Current rustls 0.23 releases with the aws-lc-rs provider offer X25519MLKEM768 by default; native-tls follows the system OpenSSL (3.5+ needed). |
| Solana keys | Solana accounts and transactions are signed with Ed25519 (`tweetnacl`, `@solana/web3.js`) in the wallet manager and the Solana wallet toolkit. | Quantum-vulnerable. NIST IR 8547 deprecates EdDSA after 2030 and disallows it after 2035. Account keys can only move to a post-quantum scheme through a Solana protocol change; this repository will follow one when it ships. |
| EVM keys | EVM accounts and transactions are signed with secp256k1 ECDSA (`viem`, `@noble/curves`). Ethereum keystore files follow Web3 Secret Storage v3 (scrypt and AES-128-CTR), a format fixed by the standard. | Quantum-vulnerable, on the same IR 8547 dates as ECDSA. Only an Ethereum protocol change (for example account abstraction with a post-quantum verifier) can move account keys. The keystore cipher cannot change without breaking compatibility with other wallets. |
| Wallet vault and stored sessions | The wallet manager encrypts private keys and mnemonics with AES-256-GCM, a random 12-byte IV and an scrypt-derived key. Stored X session cookies use AES-256-GCM too; values written in the older unauthenticated AES-256-CBC format are still readable. | AES-256 keeps its margin against quantum search. The vault now applies its configured scrypt cost (N=2^17); before, Node's implicit N=2^14 was used, and entries written then still decrypt. |
| Secrets and tokens | API keys, session ids and tokens, webhook secrets, ENS commit secrets, CSP nonces and payment nonces are drawn from the platform CSPRNG (`crypto.randomBytes`, `randomUUID`, `getRandomValues`). A test fails if `Math.random` returns to those files. | Not affected by quantum computers; 256-bit random values keep their margin. JWT signing secrets no longer fall back to a string published in the source: without the variable they use a random per-process secret, and the session-encryption helpers refuse to run in production. |
| Hashes | No SHA-1. MD5 remains only for cache keys, partitioning, content fingerprints and alert dedupe in the Python tools, marked `usedforsecurity=False`. | Not used for signatures, MACs or passwords. SHA-256 and stronger keep their margin against quantum search. |
| Application signatures | Access tokens are HS256 JWTs (`jose`, `jsonwebtoken`) keyed by an environment secret. Wallet signatures (EIP-191, SIWE, Ed25519) and x402 payment authorizations are verified here, never issued with a repository-owned asymmetric key. `packages/novel/quantum-resistant` implements hybrid verification: a secp256k1 account signature plus an ML-DSA-65 signature (FIPS 204, `@noble/post-quantum`), with SLH-DSA (FIPS 205) and Falcon-512 as options. | HMAC-SHA-256 with a 256-bit secret is quantum-safe. Wallet and payment signatures are third-party protocols and follow the Solana and EVM rows above. The ML-DSA-65 hybrid is a standalone package that is not wired into the services yet. |
| Key exchange in code | The only public-key encryption is RSA-OAEP through Azure Key Vault in the wallet manager's HSM adapter; the private key stays in the vault. There is no application-level Diffie-Hellman. | Quantum-vulnerable to harvest-now, decrypt-later if used with RSA. It depends on the key types the cloud HSM offers; the repository will adopt ML-KEM (FIPS 203) in a hybrid with X25519 where it owns both ends of an exchange. |

Dates that apply: NIST IR 8547 (final, October 2026) deprecates quantum-vulnerable signatures and key establishment (RSA, ECDSA, EdDSA, ECDH) after 2030 and disallows them after 2035, and disallows 112-bit symmetric ciphers in 2030. CNSA 2.0 requires quantum-resistant algorithms in new US National Security System acquisitions from 2027-01-01. AES-256 and SHA-256 or stronger keep their security margin against quantum search.

Report a weakness in this section the same way as any other vulnerability. To re-run the scan: `node scripts/pq-scan.mjs <path-to-this-repo>` from [nirholas/three.ws](https://github.com/nirholas/three.ws).
<!-- pq-crypto:end -->
