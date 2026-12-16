import { DECISION_WINDOW_MS, type DifficultyTier, type TimingMode } from './contracts'

const bases = { easy: 100, medium: 150, hard: 200, expert: 250 }

export function scoreRound(input: {
  correct: boolean
  reactionMs: number | null
  timingMode: TimingMode
  difficulty: DifficultyTier
}): number {
  const { correct, reactionMs, timingMode, difficulty } = input
  if (!correct || reactionMs === null || !Number.isFinite(reactionMs) || reactionMs < 0) return 0
  const base = bases[difficulty]
  const limit = DECISION_WINDOW_MS[timingMode]
  if (limit === null) return base
  if (reactionMs >= limit) return 0
  // Floor only the final bonus so fractional caps (e.g. 37.5) are never exceeded.
  const cap = base * (timingMode === 'standard' ? 0.5 : 0.25)
  return base + Math.floor(cap * (limit - reactionMs) / limit)
}
