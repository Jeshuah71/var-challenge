import { expect, it } from 'vitest'
import { createSeed, normalizeSeed, parseTimingMode } from './seed'

it('normalizes 4–12 ASCII letters and digits', () => {
  expect(normalizeSeed(' 0o1i ')).toBe('0O1I')
  expect(normalizeSeed('abcdefghijkl')).toBe('ABCDEFGHIJKL')
  for (const s of ['', 'ABC', 'ABCDEFGHIJKLM', 'ABC D', 'ABßD', 'ABC-']) {
    expect(normalizeSeed(s)).toBeNull()
  }
})

it('generates six unambiguous symbols from injected randomness', () => {
  const symbols = new Set<string>()
  for (let i = 0; i < 32; i++) {
    const seed = createSeed(() => i / 32)
    expect(seed).toMatch(/^[A-HJ-NP-Z2-9]{6}$/)
    symbols.add(seed[0])
  }
  expect(symbols.size).toBe(32)
  expect(() => createSeed(() => 1)).toThrow(RangeError)
})

it('accepts only contract modes', () => {
  for (const mode of ['standard', 'relaxed', 'practice']) expect(parseTimingMode(mode)).toBe(mode)
  for (const mode of [null, '', 'fast', 'STANDARD']) expect(parseTimingMode(mode)).toBeNull()
})
