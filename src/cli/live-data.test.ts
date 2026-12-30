/**
 * Tests for the CLI live data symbol map
 */
import { afterEach, describe, expect, it, vi } from "vitest"
import { fetchLivePrice, fetchMultiplePrices, SYMBOL_TO_ID } from "./live-data.js"

function jsonResponse(body: unknown) {
  return { ok: true, status: 200, json: async () => body } as unknown as Response
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe("SYMBOL_TO_ID", () => {
  it("maps Nano's ticker XNO to the CoinGecko id nano", () => {
    expect(SYMBOL_TO_ID.XNO).toBe("nano")
  })
})

describe("fetchLivePrice", () => {
  it("looks up XNO under /coins/nano", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        symbol: "xno",
        market_data: {
          current_price: { usd: 0.9 },
          price_change_percentage_24h: 1.5,
          market_cap: { usd: 120000000 },
          total_volume: { usd: 2000000 },
        },
      })
    )
    vi.stubGlobal("fetch", fetchMock)

    const price = await fetchLivePrice("xno")

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(String(fetchMock.mock.calls[0][0])).toContain("/coins/nano?")
    expect(price).toEqual({
      symbol: "XNO",
      price: 0.9,
      change24h: 1.5,
      marketCap: 120000000,
      volume24h: 2000000,
    })
  })

  it("still returns null without a request for an unknown symbol", async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal("fetch", fetchMock)

    expect(await fetchLivePrice("NOTACOIN")).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe("fetchMultiplePrices", () => {
  it("includes nano in the ids sent to /coins/markets", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse([
        { symbol: "btc", current_price: 100000, price_change_percentage_24h: 0.1, market_cap: 1, total_volume: 1 },
        { symbol: "xno", current_price: 0.9, price_change_percentage_24h: 1.5, market_cap: 2, total_volume: 3 },
      ])
    )
    vi.stubGlobal("fetch", fetchMock)

    const prices = await fetchMultiplePrices(["BTC", "XNO"])

    expect(String(fetchMock.mock.calls[0][0])).toContain("ids=bitcoin,nano&")
    expect(prices.get("XNO")?.price).toBe(0.9)
  })
})
