# 🤖 Automation MCP Servers

> Bots, automation tools, and background processes for crypto

## Overview

This package provides automation tools for AI agents including dust sweeping and volume boosting utilities.

## Available Servers

### 🧹 Sweep
- **Dust Sweeper** - Consolidate small balances
- **Token Cleanup** - Remove unwanted tokens

### 📊 Volume
- **Boosty Volume Bot** - DEX volume generation
- **Trading Bots** - Automated trading strategies

## Installation

```bash
# From workspace root
pnpm install

# Build automation packages
pnpm --filter "@nirholas/crypto-automation" build
```

## Configuration

```bash
# Dust Sweeper
PRIVATE_KEY=0x...
MIN_DUST_VALUE_USD=0.10
```

## Usage

### Claude Desktop Configuration

```json
{
  "mcpServers": {
    "dust-sweeper": {
      "command": "node",
      "args": ["packages/automation/sweep/dust-sweeper/dist/index.js"],
      "env": {
        "PRIVATE_KEY": "your_key"
      }
    }
  }
}
```

## Available Tools

### Sweep Tools
| Tool | Description |
|------|-------------|
| `scan_dust` | Find dust tokens |
| `sweep_to_eth` | Swap dust to ETH |
| `sweep_to_usdc` | Swap dust to USDC |
| `estimate_sweep` | Estimate sweep value |

### Volume Tools
| Tool | Description |
|------|-------------|
| `generate_volume` | Create trading volume |
| `analyze_volume` | Analyze trading patterns |
| `volume_report` | Get volume metrics |

## ⚠️ Important Disclaimers

### Trading Bots
- Volume generation may violate exchange ToS
- Use at your own risk
- Not financial advice
- Test on testnet first

### Dust Sweeping
- Verify transactions before signing
- Some tokens may be honeypots
- Gas costs may exceed dust value
- Check token contracts

## Architecture

```
packages/automation/
├── sweep/              # Dust sweeping tools
│   └── dust-sweeper/   # Main sweeper
└── volume/             # Volume tools
    └── boosty/         # Volume bot
```

## License

Apache-2.0

---

## 👤 Author

**nich** - Building the most extensive crypto MCP repository

- 🐙 GitHub: [@nirholas](https://github.com/nirholas)
- 🐦 Twitter: [@nichxbt](https://x.com/nichxbt)
- 📦 NPM: [@nirholas](https://www.npmjs.com/~nirholas)

## 🤝 Contributing

Contributions welcome! See [CONTRIBUTING.md](../../CONTRIBUTING.md)

## 📄 License

Apache-2.0 - see [LICENSE](../../LICENSE)
