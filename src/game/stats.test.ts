import { expect, it } from 'vitest'
import { sampleScenario } from '../engine/sampleScenario'
import { analyzeScenario } from './analysis'
import type { RoundResult } from './contracts'
import { computeStats } from './stats'

function result(ms: number | null, correct: boolean, margin = 300): RoundResult {
  return {
    roundIndex: 0, difficulty: 'easy', points: correct ? 100 : 0, correct,
    answer: ms === null ? 'timeout' : correct ? 'offside' : 'onside', reactionMs: ms,
    analysis: { ...analyzeScenario(sampleScenario), marginCm: margin },
  }
}

it('keeps missing observations null', () => {
  for (const rows of [[], [result(null, false)]]) {
    expect(computeStats(rows)).toMatchObject({
      accuracy: 0, timeouts: rows.length, fastestCorrectMs: null,
      averageReactionMs: null, closestCorrectCm: null, bestStreak: 0,
    })
  }
})

it('breaks streaks on misses and timeouts, averaging answered rounds only', () => {
  expect(computeStats([
    result(200, true), result(100, true), result(null, false),
    result(300, true), result(10, false, 0),
    { ...result(150, true, -5), difficulty: 'expert' },
  ])).toEqual({
    total: 6, correct: 4, score: 400, accuracy: 4 / 6, timeouts: 1, bestStreak: 2,
    fastestCorrectMs: 100, averageReactionMs: 152, closestCorrectCm: 5,
    byDifficulty: {
      easy: { correct: 3, total: 5 }, expert: { correct: 1, total: 1 },
      medium: { correct: 0, total: 0 }, hard: { correct: 0, total: 0 },
    },
  })
})

it('preserves zero minima', () => {
  expect(computeStats([result(0, true, 0), result(50, true)])).toMatchObject({
    fastestCorrectMs: 0, closestCorrectCm: 0,
  })
})
