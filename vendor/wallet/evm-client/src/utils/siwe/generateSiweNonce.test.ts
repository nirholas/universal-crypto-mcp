import { expect, test, vi } from 'vitest'

import { generateSiweNonce } from './generateSiweNonce.js'

test('default', () => {
  const nonce = generateSiweNonce()
  expect(nonce.length).toMatchInlineSnapshot('96')
  expect(nonce).toMatch(/^[0-9a-f]{96}$/)
})

test('draws from crypto.getRandomValues and never from Math.random', () => {
  const math = vi.spyOn(Math, 'random')
  const crypt = vi.spyOn(crypto, 'getRandomValues')
  generateSiweNonce()
  expect(crypt).toHaveBeenCalledTimes(1)
  expect(math).not.toHaveBeenCalled()
  math.mockRestore()
  crypt.mockRestore()
})
