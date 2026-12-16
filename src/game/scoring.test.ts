import { expect, it } from 'vitest'
import { scoreRound } from './scoring'
import type { TimingMode } from './contracts'

it.each([
  { difficulty: 'easy', base: 100 }, { difficulty: 'medium', base: 150 },
  { difficulty: 'hard', base: 200 }, { difficulty: 'expert', base: 250 },
] as const)('caps and expires $difficulty points', ({ difficulty, base }) => {
  const points = (timingMode: TimingMode, reactionMs: number | null, correct = true) =>
    scoreRound({ timingMode, difficulty, reactionMs, correct })
  for (const mode of ['standard', 'relaxed', 'practice'] as const) {
    expect(points(mode, 0, false)).toBe(0)
    for (const value of [null, -1, NaN, Infinity]) expect(points(mode, value)).toBe(0)
    if (mode === 'practice') {
      expect(points(mode, 0)).toBe(base)
      expect(points(mode, 99999)).toBe(base)
      continue
    }
    const limit = mode === 'standard' ? 3000 : 10000
    const bonus = base / (mode === 'standard' ? 2 : 4)
    expect(points(mode, 0)).toBe(base + Math.round(bonus))
    expect(points(mode, limit / 2)).toBe(base + Math.round(bonus / 2))
    expect(points(mode, limit - 0.1)).toBe(base)
    expect(points(mode, limit)).toBe(0)
    expect(points(mode, limit + 1)).toBe(0)
  }
})

it.each([
  { difficulty: 'medium', maximum: 188, halfway: 169 },
  { difficulty: 'expert', maximum: 313, halfway: 281 },
] as const)('rounds fractional relaxed bonuses once for $difficulty', ({ difficulty, maximum, halfway }) => {
  const points = (reactionMs: number) =>
    scoreRound({ difficulty, timingMode: 'relaxed', correct: true, reactionMs })
  expect(points(0)).toBe(maximum)
  expect(points(5000)).toBe(halfway)
})
