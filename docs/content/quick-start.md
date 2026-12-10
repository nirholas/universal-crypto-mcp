---
title: Quick Start
description: Run the Universal Crypto MCP server with npx and connect it to Claude Desktop, Cursor or ChatGPT in a few minutes.
---

# Quick Start Guide

Universal Crypto MCP is a Model Context Protocol server with 720 tools for EVM blockchains. This page gets it running and connected to an AI client.

## Prerequisites

- Node.js 22.20+ or 24.5+
- An MCP client: Claude Desktop, Claude Code, Cursor, or ChatGPT Developer Mode

You do not need an RPC key or any API key to start. Public RPC endpoints and the free tiers of CoinGecko, DefiLlama, GoPlus and GeckoTerminal are used by default.

## Run it

```bash
npx -y @nirholas/universal-crypto-mcp
```

This starts the server over stdio, which is what Claude Desktop and Cursor expect.

## Connect Claude Desktop or Cursor

Add this to `claude_desktop_config.json` (Claude Desktop) or to your MCP settings (Cursor):

```json
{
  "mcpServers": {
    "universal-crypto-mcp": {
      "command": "npx",
      "args": ["-y", "@nirholas/universal-crypto-mcp@latest"],
      "env": {
        "PRIVATE_KEY": "your_private_key_here (optional, only for transactions)"
      }
    }
  }
}
```

Restart the client, then try:

> "What's the current price of Ethereum?"
> "Show me gas prices on Arbitrum and Base."
> "Is this token a honeypot? 0x..."

## Connect ChatGPT

ChatGPT connects to an HTTP endpoint instead of stdio:

```bash
npx -y @nirholas/universal-crypto-mcp@latest --http
```

Then add `http://localhost:3001/mcp` as an app in ChatGPT Developer Mode. See the [ChatGPT setup guide](mcp-server/chatgpt-setup.md).

## Server modes

| Mode | Command | Use for |
|------|---------|---------|
| stdio | `npx -y @nirholas/universal-crypto-mcp` | Claude Desktop, Claude Code, Cursor |
| HTTP | `npx -y @nirholas/universal-crypto-mcp --http` | ChatGPT Developer Mode |
| SSE | `npx -y @nirholas/universal-crypto-mcp --sse` | Legacy HTTP clients |

## Optional configuration

| Variable | Purpose |
|----------|---------|
| `PRIVATE_KEY` | Required only for write operations such as swaps and transfers. Read-only tools work without it. |
| `COINGECKO_API_KEY`, `LUNARCRUSH_API_KEY`, `CRYPTOPANIC_API_KEY`, `RUBIC_API_KEY` | Raise rate limits or unlock extra data. |
| `ETHEREUM_RPC_URL`, `ARBITRUM_RPC_URL`, `BASE_RPC_URL` | Use your own RPC endpoints instead of the public defaults. |

Use a dedicated wallet with a small balance for `PRIVATE_KEY`. See [configuration](mcp-server/configuration.md) for every option.

## Next steps

- [Quick reference](quick-reference.md) for the commands you will use most
- [Tool catalog](tools/catalog.md) for what the 720 tools cover
- [Example prompts](prompts/index.md) to copy and paste
- [FAQ](faq.md)
