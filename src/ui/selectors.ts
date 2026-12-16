/**
 * Read-only views over GameState for display.
 *
 * Nothing here decides an outcome. Verdicts, margins, points and stats all
 * come from src/game (and through it, the human offside engine). These
 * helpers only format those values for people to read.
 */

import { DECISION_WINDOW_MS, TOTAL_ROUNDS } from '../game/contracts'
import type { DifficultyTier, GameState, RoundResult, TimingMode } from '../game/contracts'

export const DIFFICULTY_LABEL: Readonly<Record<DifficultyTier, string>> = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
  expert: 'Expert',
}

/** 1–4, for the difficulty pips on the scoreboard. */
export const DIFFICULTY_LEVEL: Readonly<Record<DifficultyTier, number>> = {
  easy: 1,
  medium: 2,
  hard: 3,
  expert: 4,
}

/** "03 / 10". Before the first round it shows round 1. */
export function formatRound(roundIndex: number): { current: string; total: string } {
  const pad = (n: number) => String(n).padStart(2, '0')
  return { current: pad(Math.min(roundIndex + 1, TOTAL_ROUNDS)), total: pad(TOTAL_ROUNDS) }
}

/**
 * Consecutive correct calls ending with the latest result. This uses the same
 * rule as computeStats().bestStreak: a wrong call or a timeout resets it.
 */
export function currentStreak(results: readonly RoundResult[]): number {
  let streak = 0
  for (let i = results.length - 1; i >= 0 && results[i].correct; i--) streak++
  return streak
}

/**
 * Formats the exact integer margin from RoundAnalysis. It never subtracts
 * float positions (CONTRACTS: Distance). Under a meter it reads in
 * centimeters, which is how close calls are discussed on broadcasts.
 */
export function formatMargin(marginCm: number): string {
  const cm = Math.abs(marginCm)
  return cm < 100 ? `${cm} cm` : `${(cm / 100).toFixed(2)} m`
}

/** "Offside by 42 cm", "Onside by 1.20 m" or "Level — onside". */
export function describeVerdict(marginCm: number): string {
  if (marginCm === 0) return 'Level — onside'
  return `${marginCm > 0 ? 'Offside' : 'Onside'} by ${formatMargin(marginCm)}`
}

/** Seconds with one decimal for the clock, e.g. 2400 → "2.4". */
export function formatClock(ms: number): string {
  return (Math.max(0, ms) / 1000).toFixed(1)
}

/** The decision window in seconds for copy, e.g. "3 seconds". Null when untimed. */
export function describeWindow(mode: TimingMode): string | null {
  const ms = DECISION_WINDOW_MS[mode]
  return ms === null ? null : `${ms / 1000} seconds`
}

/** The latest result while a round is under review, otherwise null. */
export function reviewedResult(state: GameState): RoundResult | null {
  return state.phase === 'review' ? (state.results.at(-1) ?? null) : null
}

/**
 * The sentence the screen-reader live region speaks when the phase changes.
 * Each phase has its own message, so every transition is announced.
 */
export function announcePhase(state: GameState): string {
  const round = `Round ${Math.min(state.roundIndex + 1, TOTAL_ROUNDS)} of ${TOTAL_ROUNDS}`
  switch (state.phase) {
    case 'ready':
      return 'VAR Challenge. Ten offside decisions. Press Start match to begin.'
    case 'approach':
      return `${round}, ${state.round ? DIFFICULTY_LABEL[state.round.difficulty] : ''}. Watch the play.`
    case 'decision': {
      const receiver = state.round?.scenario.attacker.id
      const window = describeWindow(state.timingMode)
      return `Pass played. Is number ${receiver} onside or offside?${window ? ` You have ${window}.` : ''}`
    }
    case 'review': {
      const result = reviewedResult(state)
      if (!result) return ''
      const call = result.answer === 'timeout' ? 'Time expired' : `You called ${result.answer}`
      return `${describeVerdict(result.analysis.marginCm)}. ${call}. ${result.correct ? 'Correct' : 'Incorrect'}, ${result.points} points.`
    }
    case 'complete':
      return `Full time. Final score ${state.score}.`
  }
}
