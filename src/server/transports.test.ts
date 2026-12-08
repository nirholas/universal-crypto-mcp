/**
 * HTTP and SSE transports must wait for startServer() (which is async) before
 * connecting a transport to the returned McpServer.
 */
import { createServer } from "node:net"
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"

vi.mock("./base", () => ({
  // Same contract as the real startServer: resolves to a connected-ready McpServer.
  startServer: async () => new McpServer({ name: "transport-test", version: "0.0.0" })
}))

const freePort = () =>
  new Promise<number>((resolvePort, reject) => {
    const probe = createServer()
    probe.once("error", reject)
    probe.listen(0, () => {
      const address = probe.address()
      probe.close(() => resolvePort(typeof address === "object" && address ? address.port : 0))
    })
  })

describe("HTTP transport", () => {
  let port: number
  const previousPort = process.env.PORT

  beforeAll(async () => {
    port = await freePort()
    process.env.PORT = String(port)
    const { startHTTPServer } = await import("./http")
    await startHTTPServer()
  })

  afterAll(() => {
    if (previousPort === undefined) delete process.env.PORT
    else process.env.PORT = previousPort
  })

  it("accepts an initialize request and opens a session", async () => {
    const response = await fetch(`http://127.0.0.1:${port}/mcp`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream"
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-03-26",
          capabilities: {},
          clientInfo: { name: "transports-test", version: "1.0.0" }
        }
      })
    })

    const body = await response.text()
    expect(response.status).toBe(200)
    expect(response.headers.get("mcp-session-id")).toBeTruthy()
    expect(body).toContain("transport-test")
  })
})

describe("SSE transport", () => {
  let port: number
  const previousPort = process.env.PORT

  beforeAll(async () => {
    port = await freePort()
    process.env.PORT = String(port)
    const { startSSEServer } = await import("./sse")
    await startSSEServer()
  })

  afterAll(() => {
    if (previousPort === undefined) delete process.env.PORT
    else process.env.PORT = previousPort
  })

  it("streams an endpoint event to a client that connects to /sse", async () => {
    const controller = new AbortController()
    const response = await fetch(`http://127.0.0.1:${port}/sse`, { signal: controller.signal })
    expect(response.status).toBe(200)

    const reader = response.body!.getReader()
    const first = await reader.read()
    controller.abort()

    expect(new TextDecoder().decode(first.value)).toContain("event: endpoint")
  })
})
