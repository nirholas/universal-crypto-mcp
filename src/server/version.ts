import packageJson from "../../package.json"

/**
 * The published package version, reported to MCP clients in serverInfo.
 * tsup inlines package.json at build time and tsx loads it at runtime, so the
 * value cannot drift from the published version.
 */
export const serverVersion: string = packageJson.version
