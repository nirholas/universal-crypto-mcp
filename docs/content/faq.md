# Frequently Asked Questions

## General

### What is Universal Crypto MCP?

Universal Crypto MCP is a [Model Context Protocol](https://modelcontextprotocol.io) server, published on npm as `@nirholas/universal-crypto-mcp`, that connects AI assistants (Claude, ChatGPT, Cursor) to blockchain networks. It exposes 720 tools for swaps, bridges, DeFi lending and staking, market data, GoPlus security checks and x402 payments.

### Is it free?

The npm package is free to download and run, and the source is public on GitHub. The code is not under an open-source license: the [LICENSE](https://github.com/nirholas/universal-crypto-mcp/blob/main/LICENSE) file says all rights reserved, so read it before redistributing or modifying the code. The free data sources it uses (CoinGecko, DefiLlama, GoPlus, GeckoTerminal) have their own rate limits and terms.

### Which AI assistants are supported?

- **Claude Desktop** - Full support via MCP
- **ChatGPT** - Via HTTP mode (`--http`) in Developer Mode
- **Cursor** - Via MCP configuration
- **Any MCP-compatible client** - Will work out of the box

### Which blockchains are supported?

20+ chains, EVM and multi-chain:
- Ethereum, Arbitrum, Base, Polygon, Optimism
- BNB Chain, opBNB, Avalanche, Fantom
- zkSync Era, Linea, Scroll, Blast, Mode, Mantle
- Solana, TON, XRP Ledger, Bitcoin, Litecoin, THORChain, Cosmos, Near, Sui, Aptos

---

## Setup & Configuration

### How do I install it?

```bash
npx -y @nirholas/universal-crypto-mcp
```

Requires Node.js 22.20+ or 24.5+. To work on the code instead, clone the repository and run `pnpm install` and `pnpm build`.

Then add to your Claude Desktop config. See the [Quick Start Guide](mcp-server/quickstart.md).

### Do I need API keys?

No. CoinGecko, DefiLlama, GoPlus and GeckoTerminal work on their free tiers, and public RPC endpoints are used by default.

Optional keys raise limits or unlock extra data:
- **CoinGecko** (`COINGECKO_API_KEY`) - Better rate limits for price data
- **LunarCrush** (`LUNARCRUSH_API_KEY`) - Social sentiment
- **CryptoPanic** (`CRYPTOPANIC_API_KEY`) - Crypto news
- **Rubic** (`RUBIC_API_KEY`) - Best cross-chain swap routes

### Can I use it without a private key?

Yes! Without a private key, you get full read-only access:
- Check balances and positions
- Get swap quotes
- Analyze contracts
- View market data

Add a private key only when you want to execute transactions.

### How do I configure for multiple chains?

Every tool accepts a chain name or chain ID, and public RPC endpoints are built in, so no per-chain configuration is needed.

---

## Security

### Is it safe to use my private key?

The key is read from your environment (`PRIVATE_KEY`) on your machine and is used to sign transactions locally. As with any hot wallet, follow these practices:

1. **Use a dedicated wallet** - Don't use your main wallet
2. **Fund minimally** - Only keep what you need for transactions
3. **Review transactions** - Check each action your AI client proposes before you approve it

### Can the AI drain my wallet?

Write tools (swaps, transfers, approvals) only work when `PRIVATE_KEY` is set. Without it the server is read-only. If you do set one, use a dedicated wallet with a small balance and review every transaction your AI client proposes before approving it. You are responsible for the transactions your key signs.

### Has the code been audited?

Not yet formally audited. We encourage security researchers to review the code and report issues via our [security policy](https://github.com/nirholas/universal-crypto-mcp/security/policy).

---

## Features

### Can I execute real trades?

Yes, with a private key configured you can:
- Execute swaps on DEXs
- Supply/withdraw from lending protocols
- Bridge assets between chains
- Stake tokens

### Does it support NFTs?

NFT support is limited currently:
- ✅ Check NFT ownership
- ✅ View NFT metadata
- ❌ Buy/sell NFTs (coming soon)
- ❌ NFT portfolio tracking (coming soon)

### Can I set up automated trading?

The MCP protocol is designed for interactive use, not unattended automation. For automated trading, you'd need to build additional infrastructure around the server.

### Does it support limit orders?

Currently supports:
- ✅ Market swaps
- ✅ Swap quotes
- ❌ Limit orders (on roadmap)

---

## Troubleshooting

### Claude says "tool not found"

1. Rebuild the project: `npm run build`
2. Restart Claude Desktop
3. Check your config path is correct

### Transactions are failing

Common causes:
- Insufficient gas (try increasing gas limit)
- Stale quotes (prices moved, retry)
- Insufficient balance (check you have enough + gas)
- Network congestion (try later or increase gas price)

### Getting rate limited

If you're hitting rate limits:
1. Add your own API keys (CoinGecko, etc.)
2. Reduce query frequency
3. Use caching (Claude naturally caches recent data)

### The balance shown is wrong

- Prices update every few minutes
- New transactions need block confirmations
- Some tokens may not have price feeds

---

## Development

### Can I add new chains?

Yes! See the [Contributing Guide](contributing/index.md). The modular architecture makes adding chains straightforward.

### Can I add custom tools?

Absolutely. The server uses a modular tool system. Create a new file in `src/modules/` following the existing patterns.

### How do I run tests?

```bash
npm test              # Run all tests
npm run test:watch    # Watch mode
npm run test:coverage # With coverage
```

### Can I use this in my own project?

The package is published on npm as `@nirholas/universal-crypto-mcp`, but the code is licensed all rights reserved (see the [LICENSE](https://github.com/nirholas/universal-crypto-mcp/blob/main/LICENSE) file). Ask the author before building a product on it or redistributing it.

---

## Roadmap

### What's coming next?

See the [GitHub Issues](https://github.com/nirholas/universal-crypto-mcp/issues) for the full roadmap. Highlights:

- **Q1 2026**: NFT support, limit orders
- **Q2 2026**: Hardware wallet integration
- **Q3 2026**: Advanced analytics, alerts

### How can I request features?

Open a [GitHub Issue](https://github.com/nirholas/universal-crypto-mcp/issues/new) with the "feature request" template.

### How can I contribute?

See our [Contributing Guide](contributing/index.md). We welcome:
- Bug fixes
- New features
- Documentation improvements
- Translations

---

## Contact

### Where can I get help?

- **GitHub Issues** - Bug reports and feature requests
- **GitHub Discussions** - General questions
- **Twitter** - [@nichxbt](https://x.com/nichxbt)

### Who built this?

Built by [Nich](https://x.com/nichxbt). See [GitHub](https://github.com/nirholas) for more projects.

---

## Still have questions?

Open a [GitHub Discussion](https://github.com/nirholas/universal-crypto-mcp/discussions) or tweet [@nichxbt](https://x.com/nichxbt)!
