/**
 * The server entry point must start under plain ESM runtimes (tsx, used by
 * `pnpm dev` and the e2e suite), not only from the bundled dist build.
 */
import { spawnSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, it } from "vitest"

const root = resolve(__dirname, "../..")
const packageVersion = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8")).version as string

describe("serverVersion", () => {
  it("is the version in package.json when loaded as native ESM through tsx", () => {
    const result = spawnSync(
      process.execPath,
      [
        "--import",
        "tsx",
        "--input-type=module",
        "--eval",
        "import('./src/server/version.ts').then((m) => console.log(m.serverVersion))"
      ],
      { cwd: root, encoding: "utf8", timeout: 60_000 }
    )

    expect(result.stderr).not.toMatch(/require is not defined/)
    expect(result.status).toBe(0)
    expect(result.stdout.trim()).toBe(packageVersion)
  }, 90_000)
})
