import type { TimingMode } from './contracts'

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function normalizeSeed(input: string): string | null {
  // Validate before folding so Unicode expansions cannot alias shared ASCII codes.
  const trimmed = input.trim()
  return /^[a-zA-Z0-9]{4,12}$/.test(trimmed) ? trimmed.toUpperCase() : null
}

export function createSeed(random: () => number): string {
  return Array.from({ length: 6 }, () => {
    const value = random()
    if (!(value >= 0 && value < 1)) throw new RangeError('Expected randomness in [0, 1)')
    return alphabet[Math.floor(value * alphabet.length)]
  }).join('')
}

export function parseTimingMode(input: string | null): TimingMode | null {
  return input === 'standard' || input === 'relaxed' || input === 'practice' ? input : null
}
