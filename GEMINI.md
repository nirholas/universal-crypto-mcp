# universal-crypto-mcp

> Universal Crypto MCP is a Model Context Protocol server with 720 tools that lets AI agents swap, bridge, lend, stake and pay across EVM blockchains. Published on npm as `@nirholas/universal-crypto-mcp`, it runs over stdio, HTTP (`--http`, port 3001, `/mcp`) or SSE (`--sse`).

### Terminal Management

- **Always use background terminals** (`isBackground: true`) for every command so a terminal ID is returned
- **Always kill the terminal** after the command completes, whether it succeeds or fails. Never leave terminals open
- Do not reuse foreground shell sessions: stale sessions block future terminal operations in Codespaces
- In GitHub Codespaces, agent-spawned terminals may be hidden but still work. Do not assume a terminal is broken if you cannot see it
- If a terminal appears unresponsive, kill it and create a new one rather than retrying in the same terminal
