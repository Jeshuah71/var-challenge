import type { GameStats, RoundResult } from './contracts'

export function computeStats(results: readonly RoundResult[]): GameStats {
  const stats: GameStats = {
    total: results.length, score: 0, accuracy: 0, correct: 0, timeouts: 0,
    averageReactionMs: null, fastestCorrectMs: null, closestCorrectCm: null, bestStreak: 0,
    byDifficulty: {
      easy: { correct: 0, total: 0 }, medium: { correct: 0, total: 0 },
      hard: { correct: 0, total: 0 }, expert: { correct: 0, total: 0 },
    },
  }
  let streak = 0
  let elapsed = 0
  for (const result of results) {
    const tier = stats.byDifficulty[result.difficulty]
    tier.total++
    stats.score += result.points
    // Wrong answers still measure reaction time, but timeouts have no observation.
    if (result.reactionMs === null) stats.timeouts++
    else elapsed += result.reactionMs
    if (!result.correct || result.reactionMs === null) {
      streak = 0
      continue
    }
    tier.correct++
    stats.correct++
    stats.bestStreak = Math.max(stats.bestStreak, ++streak)
    stats.fastestCorrectMs = Math.min(stats.fastestCorrectMs ?? Infinity, result.reactionMs)
    stats.closestCorrectCm = Math.min(stats.closestCorrectCm ?? Infinity, Math.abs(result.analysis.marginCm))
  }
  if (stats.total) stats.accuracy = stats.correct / stats.total
  const answered = stats.total - stats.timeouts
  if (answered) stats.averageReactionMs = elapsed / answered
  return stats
}
