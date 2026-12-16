import { TOTAL_ROUNDS, type DifficultyTier } from './contracts'

export const bandsCm: Record<DifficultyTier, readonly [number, number]> = {
  easy: [200, 500], medium: [75, 199], hard: [25, 74], expert: [0, 24],
}

export function difficultyForRound(roundIndex: number): DifficultyTier {
  if (!Number.isInteger(roundIndex) || roundIndex < 0 || roundIndex >= TOTAL_ROUNDS) {
    throw new RangeError('Invalid round index')
  }
  if (roundIndex < 3) return 'easy'
  if (roundIndex < 6) return 'medium'
  return roundIndex < 8 ? 'hard' : 'expert'
}
