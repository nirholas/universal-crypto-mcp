/**
 * Tests for the Nano (XNO) vendor module
 * @license Apache-2.0
 */
import { createHash } from "crypto"

import { describe, it, expect, vi, beforeEach } from "vitest"

import {
  blake2b,
  isValidNanoAddress,
  nanoAddressToPublicKey,
  nanoPaymentUri,
  normalizeNanoAddress,
  publicKeyToNanoAddress,
  rawToXno,
  registerNano,
  xnoToRaw
} from "./index.js"

// The Nano genesis account and its public key.
const GENESIS = "nano_3t6k35gi95xu6tergt6p69ck76ogmitsa8mnijtpxm9fkcm736xtoncuohr3"
const GENESIS_PUB = "E89208DD038FBB269987689621D52292AE9C35941A7484756ECCED92A65093BA"
const ACCOUNT = "nano_1natrium1o3z5519ifou7xii8crpxpk8y65qmkih8e8bpsjri651oza8imdd"
const SENDER = "nano_3rksbipm1b1g64gw6t36ufc77q7mtw1uybnto4xyn1e7ae5aikyknb9fg4su"
const RECEIVE_HASH = "DF98B2C1C15DD32082F38BDA97DDE6639810CA784B54F7F91D46A443078C4D0D"

const mockFetch = vi.fn()
global.fetch = mockFetch as any

// Request bodies the node received, in order.
const sent: any[] = []

async function bodyOf(input: any, init: any): Promise<any> {
  if (init?.body !== undefined) return JSON.parse(String(init.body))
  return JSON.parse(await (input as Request).text())
}

function nodeAnswers(byAction: Record<string, any>) {
  mockFetch.mockImplementation(async (input: any, init: any) => {
    const body = await bodyOf(input, init)
    sent.push(body)
    const answer = byAction[body.action] ?? { error: `unexpected ${body.action}` }
    return { ok: true, status: 200, json: async () => answer }
  })
}

function tools() {
  const handlers: Record<string, (args: any) => Promise<any>> = {}
  const server = {
    tool: (name: string, _desc: string, _schema: unknown, handler: (args: any) => Promise<any>) => {
      handlers[name] = handler
    }
  }
  registerNano(server as any)
  return handlers
}

async function call(name: string, args: any = {}): Promise<string> {
  const result = await tools()[name]!(args)
  return result.content[0].text
}

describe("blake2b", () => {
  it("matches the RFC 7693 test vector for 'abc'", () => {
    const out = Buffer.from(blake2b(new TextEncoder().encode("abc"), 64)).toString("hex")
    expect(out).toBe(
      "ba80a53f981c4d0d6a2797b69f12f6e94c212f14685ac4b74b12bb6fdbffa2d1" +
        "7d87c5392aab792dc252d5de4533cc9518d38aa8dbf1925ab92386edd4009923"
    )
  })

  it("matches Node's blake2b512 across block boundaries", () => {
    for (const len of [0, 1, 32, 127, 128, 129, 255, 256, 300]) {
      const input = new Uint8Array(len).map((_, i) => (i * 31 + 7) & 0xff)
      const ours = Buffer.from(blake2b(input, 64)).toString("hex")
      expect(ours).toBe(createHash("blake2b512").update(input).digest("hex"))
    }
  })
})

describe("addresses", () => {
  it("decodes the genesis account to its public key", () => {
    const pub = nanoAddressToPublicKey(GENESIS)
    expect(Buffer.from(pub!).toString("hex").toUpperCase()).toBe(GENESIS_PUB)
    expect(publicKeyToNanoAddress(Buffer.from(GENESIS_PUB, "hex"))).toBe(GENESIS)
  })

  it("reads the legacy xrb_ prefix and uppercase as the same account", () => {
    expect(normalizeNanoAddress(GENESIS.replace("nano_", "xrb_").toUpperCase())).toBe(GENESIS)
  })

  it("refuses a wrong checksum, a wrong length and another chain's address", () => {
    const flipped = GENESIS.slice(0, -1) + (GENESIS.endsWith("3") ? "4" : "3")
    expect(isValidNanoAddress(flipped)).toBe(false)
    expect(isValidNanoAddress(GENESIS.slice(0, -1))).toBe(false)
    expect(isValidNanoAddress("rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTh")).toBe(false)
    expect(isValidNanoAddress(ACCOUNT)).toBe(true)
  })
})

describe("units and payment requests", () => {
  it("converts raw and XNO exactly, at 30 decimals", () => {
    expect(rawToXno("1000000000000000000000000000000")).toBe("1")
    expect(rawToXno("420000000000000000000000000")).toBe("0.00042")
    expect(rawToXno("1")).toBe("0.000000000000000000000000000001")
    expect(xnoToRaw("0.00042")).toBe("420000000000000000000000000")
    expect(xnoToRaw("133248297.920938463463374607431768211455")).toBe(
      "133248297920938463463374607431768211455"
    )
    expect(() => xnoToRaw("0.0000000000000000000000000000001")).toThrow()
    expect(() => xnoToRaw("-1")).toThrow()
  })

  it("builds a nano: URI with the amount in raw", () => {
    expect(nanoPaymentUri(GENESIS, { amountXno: "1.5", label: "Order 7" })).toBe(
      `nano:${GENESIS}?amount=1500000000000000000000000000000&label=Order%207`
    )
    expect(nanoPaymentUri(GENESIS)).toBe(`nano:${GENESIS}`)
    expect(() => nanoPaymentUri("nano_bad")).toThrow()
  })
})

describe("tools", () => {
  beforeEach(() => {
    mockFetch.mockReset()
    sent.length = 0
  })

  it("registers the read-only Nano tools", () => {
    expect(Object.keys(tools()).sort()).toEqual([
      "nano_convert_units",
      "nano_create_payment_request",
      "nano_get_account_info",
      "nano_get_balance",
      "nano_get_block",
      "nano_get_network_status",
      "nano_get_transaction_history",
      "nano_validate_address"
    ])
  })

  it("nano_get_balance reports balance and receivable in XNO", async () => {
    nodeAnswers({
      account_balance: {
        balance: "461871436837026572309136379429831",
        pending: "0",
        receivable: "2000000000000000000000000000000"
      }
    })
    const out = await call("nano_get_balance", { address: ACCOUNT })
    expect(out).toContain("461.871436837026572309136379429831 XNO")
    expect(out).toContain("Receivable (not yet received): 2 XNO")
    expect(sent[0]).toEqual({ action: "account_balance", account: ACCOUNT })
  })

  it("nano_get_balance refuses an invalid address without calling the node", async () => {
    const out = await call("nano_get_balance", { address: "nano_1234" })
    expect(out).toMatch(/Invalid Nano address/)
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it("nano_get_account_info explains an unopened account", async () => {
    nodeAnswers({ account_info: { error: "Account not found" } })
    expect(await call("nano_get_account_info", { address: GENESIS })).toMatch(/not opened yet/)
  })

  it("nano_get_transaction_history lists sends and receives", async () => {
    nodeAnswers({
      account_history: {
        account: ACCOUNT,
        history: [
          {
            type: "receive",
            account: SENDER,
            amount: "420000000000000000000000000",
            local_timestamp: "1798448481",
            height: "3236",
            hash: RECEIVE_HASH
          },
          {
            type: "send",
            account: GENESIS,
            amount: "1000000000000000000000000000000",
            local_timestamp: "0",
            height: "3235",
            hash: "A".repeat(64)
          }
        ]
      }
    })
    const out = await call("nano_get_transaction_history", { address: ACCOUNT, limit: 2 })
    expect(out).toContain(`receive 0.00042 XNO from ${SENDER}`)
    expect(out).toContain(`send 1 XNO to ${GENESIS} (time unknown)`)
    expect(sent[0].count).toBe("2")
  })

  it("nano_get_transaction_history handles an account with no history", async () => {
    nodeAnswers({ account_history: { account: ACCOUNT, history: "" } })
    expect(await call("nano_get_transaction_history", { address: ACCOUNT })).toMatch(
      /No transactions/
    )
  })

  it("nano_get_block reads a receive block and its source", async () => {
    nodeAnswers({
      block_info: {
        block_account: ACCOUNT,
        amount: "420000000000000000000000000",
        balance: "461871436837026572309136379429831",
        height: "3236",
        local_timestamp: "1798448481",
        confirmed: "true",
        contents: {
          type: "state",
          link: "DA6472068CBF8FB6D2621EF5E87B3B97C07AB844870415F381D17CF15B133CED"
        },
        subtype: "receive"
      }
    })
    const out = await call("nano_get_block", { hash: RECEIVE_HASH.toLowerCase() })
    expect(out).toContain("Type: receive")
    expect(out).toContain("Amount: 0.00042 XNO")
    expect(out).toContain("Confirmed: yes")
    expect(out).toContain(
      "Source block: DA6472068CBF8FB6D2621EF5E87B3B97C07AB844870415F381D17CF15B133CED"
    )
  })

  it("nano_get_block refuses a malformed hash and reports a missing one", async () => {
    expect(await call("nano_get_block", { hash: "xyz" })).toMatch(/64 hex/)
    expect(mockFetch).not.toHaveBeenCalled()
    nodeAnswers({ block_info: { error: "Block not found" } })
    expect(await call("nano_get_block", { hash: "B".repeat(64) })).toMatch(/Block not found/)
  })

  it("nano_get_network_status reports the cemented count", async () => {
    nodeAnswers({ block_count: { count: "227745518", unchecked: "419", cemented: "227745508" } })
    expect(await call("nano_get_network_status")).toContain("Confirmed (cemented): 227745508")
  })

  it("nano_convert_units and nano_create_payment_request need no node", async () => {
    expect(await call("nano_convert_units", { amount: "2.5", from: "xno" })).toBe(
      "2.5 XNO = 2500000000000000000000000000000 raw"
    )
    expect(await call("nano_create_payment_request", { address: GENESIS, amount: "0.1" })).toBe(
      `nano:${GENESIS}?amount=100000000000000000000000000000`
    )
    expect(mockFetch).not.toHaveBeenCalled()
  })

  it("reports an HTTP failure from the node", async () => {
    mockFetch.mockResolvedValue({ ok: false, status: 503, json: async () => ({}) })
    expect(await call("nano_get_network_status")).toMatch(/HTTP 503/)
  })
})
