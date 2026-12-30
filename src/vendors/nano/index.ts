/**
 * Nano (XNO) Vendor Module
 * Read-only tools for the Nano network: address checks, balances, account
 * history, block lookup, unit conversion and `nano:` payment requests.
 *
 * Nano has no fees and no shared block height: every account has its own
 * chain of blocks, and one block is one transaction. Amounts are integers in
 * raw, where 1 XNO = 10^30 raw.
 *
 * Environment variables:
 * - NANO_RPC_URL: Nano node RPC endpoint (default: https://rainstorm.city/api)
 *
 * @license Apache-2.0
 */
import { z } from "zod"

import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"

export const NANO_DECIMALS = 30
const RAW_PER_XNO = 10n ** 30n

function rpcUrl(): string {
  return process.env.NANO_RPC_URL || "https://rainstorm.city/api"
}

// ==================== BLAKE2b (RFC 7693) ====================
// Nano's address checksum is BLAKE2b with a 5-byte digest. The digest length
// is part of the hash's parameter block, so it cannot be cut from a longer
// digest such as Node's blake2b512.

const MASK = (1n << 64n) - 1n
const IV = [
  0x6a09e667f3bcc908n,
  0xbb67ae8584caa73bn,
  0x3c6ef372fe94f82bn,
  0xa54ff53a5f1d36f1n,
  0x510e527fade682d1n,
  0x9b05688c2b3e6c1fn,
  0x1f83d9abfb41bd6bn,
  0x5be0cd19137e2179n
]
const SIGMA = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  [14, 10, 4, 8, 9, 15, 13, 6, 1, 12, 0, 2, 11, 7, 5, 3],
  [11, 8, 12, 0, 5, 2, 15, 13, 10, 14, 3, 6, 7, 1, 9, 4],
  [7, 9, 3, 1, 13, 12, 11, 14, 2, 6, 5, 10, 4, 0, 15, 8],
  [9, 0, 5, 7, 2, 4, 10, 15, 14, 1, 11, 12, 6, 8, 3, 13],
  [2, 12, 6, 10, 0, 11, 8, 3, 4, 13, 7, 5, 15, 14, 1, 9],
  [12, 5, 1, 15, 14, 13, 4, 10, 0, 7, 6, 3, 9, 2, 8, 11],
  [13, 11, 7, 14, 12, 1, 3, 9, 5, 0, 15, 4, 8, 6, 2, 10],
  [6, 15, 14, 9, 11, 3, 0, 8, 12, 2, 13, 7, 1, 4, 10, 5],
  [10, 2, 8, 4, 7, 6, 1, 5, 15, 11, 9, 14, 3, 12, 13, 0]
]

const rotr = (x: bigint, n: bigint) => ((x >> n) | (x << (64n - n))) & MASK

function compress(h: bigint[], block: Uint8Array, t: bigint, last: boolean) {
  const m: bigint[] = []
  for (let i = 0; i < 16; i++) {
    let w = 0n
    for (let b = 7; b >= 0; b--) w = (w << 8n) | BigInt(block[i * 8 + b]!)
    m.push(w)
  }
  const v = [...h, ...IV]
  const at = (i: number) => v[i]!
  v[12] = at(12) ^ (t & MASK)
  v[13] = at(13) ^ (t >> 64n)
  if (last) v[14] = at(14) ^ MASK
  const g = (a: number, b: number, c: number, d: number, x: bigint, y: bigint) => {
    v[a] = (at(a) + at(b) + x) & MASK
    v[d] = rotr(at(d) ^ at(a), 32n)
    v[c] = (at(c) + at(d)) & MASK
    v[b] = rotr(at(b) ^ at(c), 24n)
    v[a] = (at(a) + at(b) + y) & MASK
    v[d] = rotr(at(d) ^ at(a), 16n)
    v[c] = (at(c) + at(d)) & MASK
    v[b] = rotr(at(b) ^ at(c), 63n)
  }
  for (let r = 0; r < 12; r++) {
    const s = SIGMA[r % 10]!
    const w = (i: number) => m[s[i]!]!
    g(0, 4, 8, 12, w(0), w(1))
    g(1, 5, 9, 13, w(2), w(3))
    g(2, 6, 10, 14, w(4), w(5))
    g(3, 7, 11, 15, w(6), w(7))
    g(0, 5, 10, 15, w(8), w(9))
    g(1, 6, 11, 12, w(10), w(11))
    g(2, 7, 8, 13, w(12), w(13))
    g(3, 4, 9, 14, w(14), w(15))
  }
  for (let i = 0; i < 8; i++) h[i] = h[i]! ^ at(i) ^ at(i + 8)
}

export function blake2b(input: Uint8Array, outLen: number): Uint8Array {
  const h = [...IV]
  h[0] = h[0]! ^ 0x01010000n ^ BigInt(outLen)
  let t = 0n
  let off = 0
  while (input.length - off > 128) {
    t += 128n
    compress(h, input.subarray(off, off + 128), t, false)
    off += 128
  }
  const tail = new Uint8Array(128)
  tail.set(input.subarray(off))
  t += BigInt(input.length - off)
  compress(h, tail, t, true)
  const out = new Uint8Array(outLen)
  for (let i = 0; i < outLen; i++) out[i] = Number((h[i >> 3]! >> BigInt(8 * (i & 7))) & 0xffn)
  return out
}

// ==================== ADDRESSES ====================

const ALPHABET = "13456789abcdefghijkmnopqrstuwxyz"
const ADDRESS_RE = /^(nano|xrb)_[13][13456789abcdefghijkmnopqrstuwxyz]{59}$/

function decodeBase32(s: string): bigint {
  let n = 0n
  for (const ch of s) n = (n << 5n) | BigInt(ALPHABET.indexOf(ch))
  return n
}

function encodeBase32(n: bigint, chars: number): string {
  let s = ""
  for (let i = 0; i < chars; i++) {
    s = ALPHABET.charAt(Number(n & 31n)) + s
    n >>= 5n
  }
  return s
}

/**
 * Decode a nano_ or xrb_ address to its 32-byte public key, or return null
 * when the address is malformed or its checksum does not match.
 */
export function nanoAddressToPublicKey(address: string): Uint8Array | null {
  const a = address.trim().toLowerCase()
  if (!ADDRESS_RE.test(a)) return null
  const body = a.slice(a.indexOf("_") + 1)
  // 52 chars = 4 padding bits + 256-bit key; 8 chars = 40-bit checksum.
  const key = decodeBase32(body.slice(0, 52))
  const checksum = decodeBase32(body.slice(52))
  const pub = new Uint8Array(32)
  for (let i = 0; i < 32; i++) pub[31 - i] = Number((key >> BigInt(8 * i)) & 0xffn)
  const digest = blake2b(pub, 5)
  let expected = 0n
  for (let i = 4; i >= 0; i--) expected = (expected << 8n) | BigInt(digest[i]!)
  return expected === checksum ? pub : null
}

export function isValidNanoAddress(address: string): boolean {
  return nanoAddressToPublicKey(address) !== null
}

/** The address of a 32-byte public key, with the nano_ prefix. */
export function publicKeyToNanoAddress(pub: Uint8Array): string {
  let key = 0n
  for (const b of pub) key = (key << 8n) | BigInt(b)
  const digest = blake2b(pub, 5)
  let checksum = 0n
  for (let i = 4; i >= 0; i--) checksum = (checksum << 8n) | BigInt(digest[i]!)
  return `nano_${encodeBase32(key, 52)}${encodeBase32(checksum, 8)}`
}

/** Normalise a valid address to lowercase with the nano_ prefix. */
export function normalizeNanoAddress(address: string): string {
  const pub = nanoAddressToPublicKey(address)
  if (!pub) throw new Error(`Invalid Nano address: ${address}`)
  return publicKeyToNanoAddress(pub)
}

// ==================== UNITS ====================

/** Raw (integer string) to XNO, exact, without trailing zeros. */
export function rawToXno(raw: string): string {
  if (!/^\d+$/.test(raw)) throw new Error(`Invalid raw amount: ${raw}`)
  const n = BigInt(raw)
  const whole = n / RAW_PER_XNO
  const frac = (n % RAW_PER_XNO).toString().padStart(NANO_DECIMALS, "0").replace(/0+$/, "")
  return frac ? `${whole}.${frac}` : whole.toString()
}

/** XNO (decimal string) to raw, exact; refuses more than 30 decimals. */
export function xnoToRaw(xno: string): string {
  const m = /^(\d+)(?:\.(\d+))?$/.exec(xno.trim())
  if (!m) throw new Error(`Invalid XNO amount: ${xno}`)
  const frac = m[2] ?? ""
  if (frac.length > NANO_DECIMALS) throw new Error(`XNO has at most ${NANO_DECIMALS} decimals`)
  return (BigInt(m[1]!) * RAW_PER_XNO + BigInt(frac.padEnd(NANO_DECIMALS, "0") || "0")).toString()
}

/** A `nano:` payment request URI, amount in raw as wallets expect. */
export function nanoPaymentUri(
  address: string,
  opts: { amountXno?: string; label?: string; message?: string } = {}
): string {
  const params: string[] = []
  if (opts.amountXno !== undefined) params.push(`amount=${xnoToRaw(opts.amountXno)}`)
  if (opts.label) params.push(`label=${encodeURIComponent(opts.label)}`)
  if (opts.message) params.push(`message=${encodeURIComponent(opts.message)}`)
  const uri = `nano:${normalizeNanoAddress(address)}`
  return params.length ? `${uri}?${params.join("&")}` : uri
}

// ==================== RPC ====================

const HASH_RE = /^[0-9A-Fa-f]{64}$/

export async function nanoRpc<T = any>(body: Record<string, unknown>): Promise<T> {
  const response = await fetch(rpcUrl(), {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body)
  })
  if (!response.ok) throw new Error(`Nano RPC HTTP ${response.status}`)
  const data = (await response.json()) as any
  if (data && typeof data === "object" && "error" in data) {
    throw new Error(`Nano RPC error: ${data.error}`)
  }
  return data as T
}

function text(t: string) {
  return { content: [{ type: "text" as const, text: t }] }
}

function fail(what: string, err: unknown) {
  return text(`Failed to ${what}: ${(err as Error).message}`)
}

export function registerNano(server: McpServer) {
  // ==================== ADDRESS ====================

  server.tool(
    "nano_validate_address",
    "Check a Nano (XNO) address: format and checksum. Accepts the nano_ and legacy xrb_ prefixes",
    {
      address: z.string().describe("Nano address (nano_... or xrb_...)")
    },
    async ({ address }) => {
      const pub = nanoAddressToPublicKey(address)
      if (!pub) return text(`${address} is NOT a valid Nano address`)
      const hex = Buffer.from(pub).toString("hex").toUpperCase()
      return text(`Valid Nano address\nAddress: ${publicKeyToNanoAddress(pub)}\nPublic key: ${hex}`)
    }
  )

  // ==================== BALANCE ====================

  server.tool(
    "nano_get_balance",
    "Get the XNO balance of a Nano address, and funds sent to it that it has not received yet",
    {
      address: z.string().describe("Nano address (nano_...)")
    },
    async ({ address }) => {
      try {
        const account = normalizeNanoAddress(address)
        const r = await nanoRpc<{ balance: string; receivable?: string; pending?: string }>({
          action: "account_balance",
          account
        })
        const receivable = r.receivable ?? r.pending ?? "0"
        return text(
          `XNO Balance for ${account}:\n${rawToXno(r.balance)} XNO\nReceivable (not yet received): ${rawToXno(receivable)} XNO`
        )
      } catch (err) {
        return fail("retrieve XNO balance", err)
      }
    }
  )

  // ==================== ACCOUNT INFO ====================

  server.tool(
    "nano_get_account_info",
    "Get a Nano account's state: balance, block count, representative and latest block",
    {
      address: z.string().describe("Nano address (nano_...)")
    },
    async ({ address }) => {
      try {
        const account = normalizeNanoAddress(address)
        let info: any
        try {
          info = await nanoRpc({ action: "account_info", account, representative: "true" })
        } catch (err) {
          if (/account not found/i.test((err as Error).message)) {
            return text(
              `${account} is not opened yet: it has no blocks. It opens when it receives its first payment.`
            )
          }
          throw err
        }
        return text(
          [
            `Nano account ${account}`,
            `Balance: ${rawToXno(info.balance)} XNO`,
            `Blocks: ${info.block_count}`,
            `Representative: ${info.representative ?? "unknown"}`,
            `Latest block: ${info.frontier}`,
            `Opened by block: ${info.open_block}`
          ].join("\n")
        )
      } catch (err) {
        return fail("retrieve Nano account", err)
      }
    }
  )

  // ==================== TRANSACTION HISTORY ====================

  server.tool(
    "nano_get_transaction_history",
    "Get the latest sends and receives of a Nano address",
    {
      address: z.string().describe("Nano address (nano_...)"),
      limit: z
        .number()
        .int()
        .min(1)
        .max(100)
        .optional()
        .describe("Number of transactions (default: 10, max: 100)")
    },
    async ({ address, limit = 10 }) => {
      try {
        const account = normalizeNanoAddress(address)
        const r = await nanoRpc<{ history?: any[] | "" }>({
          action: "account_history",
          account,
          count: String(limit)
        })
        const history = Array.isArray(r.history) ? r.history : []
        if (history.length === 0) return text(`No transactions found for ${account}`)
        const lines = history.map(h => {
          const when =
            h.local_timestamp && h.local_timestamp !== "0"
              ? new Date(Number(h.local_timestamp) * 1000).toISOString()
              : "time unknown"
          const dir = h.type === "send" ? "to" : "from"
          return `${h.type} ${rawToXno(h.amount)} XNO ${dir} ${h.account} (${when}) block ${h.hash}`
        })
        return text(`Last ${history.length} transactions for ${account}:\n${lines.join("\n")}`)
      } catch (err) {
        return fail("retrieve Nano history", err)
      }
    }
  )

  // ==================== BLOCK ====================

  server.tool(
    "nano_get_block",
    "Look up a Nano block (one transaction) by its 64-hex hash",
    {
      hash: z.string().describe("Block hash (64 hex characters)")
    },
    async ({ hash }) => {
      try {
        if (!HASH_RE.test(hash)) throw new Error("A Nano block hash is 64 hex characters")
        const b = await nanoRpc<any>({
          action: "block_info",
          hash: hash.toUpperCase(),
          json_block: "true"
        })
        const c = b.contents ?? {}
        const kind = b.subtype ?? c.type
        const lines = [
          `Nano block ${hash.toUpperCase()}`,
          `Type: ${kind}`,
          `Account: ${b.block_account}`,
          `Amount: ${rawToXno(b.amount ?? "0")} XNO`,
          `Balance after: ${rawToXno(b.balance ?? c.balance ?? "0")} XNO`,
          `Confirmed: ${b.confirmed === "true" || b.confirmed === true ? "yes" : "no"}`,
          `Height in account chain: ${b.height}`
        ]
        if (kind === "send") lines.push(`Recipient: ${c.link_as_account ?? c.destination}`)
        if (kind === "receive" || kind === "open") lines.push(`Source block: ${c.link ?? c.source}`)
        if (b.local_timestamp && b.local_timestamp !== "0") {
          lines.push(`Time: ${new Date(Number(b.local_timestamp) * 1000).toISOString()}`)
        }
        return text(lines.join("\n"))
      } catch (err) {
        return fail("retrieve Nano block", err)
      }
    }
  )

  // ==================== UNITS AND PAYMENT REQUESTS ====================

  server.tool(
    "nano_convert_units",
    "Convert between XNO and raw (1 XNO = 10^30 raw), exactly",
    {
      amount: z.string().describe("Amount to convert"),
      from: z.enum(["xno", "raw"]).describe("Unit of the given amount")
    },
    async ({ amount, from }) => {
      try {
        return from === "xno"
          ? text(`${amount} XNO = ${xnoToRaw(amount)} raw`)
          : text(`${amount} raw = ${rawToXno(amount)} XNO`)
      } catch (err) {
        return fail("convert units", err)
      }
    }
  )

  server.tool(
    "nano_create_payment_request",
    "Create a nano: payment URI (for a link or QR code) that a Nano wallet opens with the address and amount filled in",
    {
      address: z.string().describe("Address to be paid (nano_...)"),
      amount: z.string().optional().describe("Amount in XNO, e.g. 1.5"),
      label: z.string().optional().describe("Label shown by the wallet"),
      message: z.string().optional().describe("Message shown by the wallet")
    },
    async ({ address, amount, label, message }) => {
      try {
        return text(nanoPaymentUri(address, { amountXno: amount, label, message }))
      } catch (err) {
        return fail("create payment request", err)
      }
    }
  )

  // ==================== NETWORK ====================

  server.tool(
    "nano_get_network_status",
    "Get the Nano network's block count and how many blocks are confirmed (cemented)",
    {},
    async () => {
      try {
        const r = await nanoRpc<{ count: string; cemented?: string; unchecked?: string }>({
          action: "block_count"
        })
        return text(
          `Nano network\nBlocks: ${r.count}\nConfirmed (cemented): ${r.cemented ?? "unknown"}`
        )
      } catch (err) {
        return fail("retrieve Nano network status", err)
      }
    }
  )
}
