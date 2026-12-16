import type { Rng } from './contracts'

export function createRng(seed: string): Rng {
  // FNV-1a over UTF-16 code units. imul preserves the low 32 bits across JS engines.
  let state = 2166136261
  for (let i = 0; i < seed.length; i++) {
    state = Math.imul(state ^ seed.charCodeAt(i), 16777619)
  }

  function next() {
    // Mulberry32 uses a fixed-width state. Unsigned conversion excludes 1.
    state = (state + 0x6D2B79F5) | 0
    let x = Math.imul(state ^ (state >>> 15), state | 1)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }

  function int(min: number, max: number) {
    if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min > max) {
      throw new RangeError('Expected ordered integer bounds')
    }
    return min + Math.floor(next() * (max - min + 1))
  }

  return {
    next, int,
    pick: items => items[int(0, items.length - 1)],
    chance: probability => next() < probability,
  }
}
