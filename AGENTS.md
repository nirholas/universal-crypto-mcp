# universal-crypto-mcp Development Guidelines

> Universal Crypto MCP is a Model Context Protocol server with 720 tools that lets AI agents swap, bridge, lend, stake and pay across EVM blockchains. Published on npm as `@nirholas/universal-crypto-mcp`, it runs over stdio, HTTP (`--http`, port 3001, `/mcp`) or SSE (`--sse`).

## Project Overview

TypeScript (ESM) MCP server. Requires Node.js 22.20+ or 24.5+. The repo uses a pnpm lockfile (`pnpm-lock.yaml`); `npm run <script>` works too.

- `src/index.ts`: entry point and CLI flags (`--http` or `-h`, `--sse` or `-s`; stdio by default; `PORT` defaults to 3001).
- `src/server/`: stdio, HTTP and SSE transports.
- `src/evm/`: chain configuration and EVM tools. `src/modules/`: tool modules (market data, DeFi, DEX analytics, governance, news, wallet analytics and others). `src/vendors/`: vendored third-party MCP servers.
- `src/x402/`: x402 payment client, CLI and tools. `src/gateway/`: x402 payment gateway.
- `src/lib.ts`: library entry (`main` in package.json). `docs/`: the MkDocs site published at https://mcp.giving.

## Commands

| Task | Command |
|------|---------|
| Install | `pnpm install` |
| Run from source (stdio) | `npm run dev` (watch mode), or `npx tsx src/index.ts` |
| Run HTTP or SSE from source | `npm run dev:http`, `npm run dev:sse` |
| Build | `npm run build` (tsup, output in `dist/`) |
| Lint and typecheck | `npm run lint` (`tsc --noEmit && eslint src`) |
| Unit tests | `npm test` (vitest; `src/**/*.test.ts` and `tests/**/*.test.ts`) |
| One test file | `npx vitest run src/x402/__tests__/solana-caip2.test.ts` |
| End-to-end tests | `npm run test:e2e` |
| Inspect tools interactively | `npm run test:inspector` |
| Docs site | `cd docs && pip install -r requirements.txt && mkdocs build` |

The tool count (720) is a runtime result of the MCP `tools/list` request, not a constant in the code. Do not edit it by hand; check it against a running server before changing it in docs.

## Rules

- Write the failing test first when fixing a bug, and keep it beside the module it covers.
- Never commit private keys or `.env` files. Write tools need `PRIVATE_KEY`; read-only tools must keep working without it.
- The LICENSE file says all rights reserved. Do not change license fields or describe the project as open source.
- Solana payment networks use CAIP-2 ids from `@x402/svm`, not `solana:mainnet`.

### Terminal Management

- **Always use background terminals** (`isBackground: true`) for every command so a terminal ID is returned
- **Always kill the terminal** after the command completes, whether it succeeds or fails. Never leave terminals open
- Do not reuse foreground shell sessions: stale sessions block future terminal operations in Codespaces
- In GitHub Codespaces, agent-spawned terminals may be hidden but still work. Do not assume a terminal is broken if you cannot see it
- If a terminal appears unresponsive, kill it and create a new one rather than retrying in the same terminal

## Contributing

- Follow the existing code style
- Test changes before submitting PRs
- Update documentation when adding features
- See [CONTRIBUTING.md](CONTRIBUTING.md) for full guidelines
