/**
 * Read-only views over GameState for display.
 *
 * Nothing here decides an outcome. Verdicts, margins, points and stats all
 * come from src/game (and through it, the human offside engine). These
 * helpers only format those values for people to read.
 */

import { DECISION_WINDOW_MS, TOTAL_ROUNDS } from '../game/contracts'
import type { DifficultyTier, GameState, GameStats, RoundAnalysis, RoundResult, TimingMode } from '../game/contracts'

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

/** The distance label on the magnified bracket: "42 cm", or "Level". */
export function describeDistance(marginCm: number): string {
  return marginCm === 0 ? 'Level' : formatMargin(marginCm)
}

/** The line under the big verdict word: "by 42 cm", or "Level with the line". */
export function describeGap(marginCm: number): string {
  return marginCm === 0 ? 'Level with the line' : `by ${formatMargin(marginCm)}`
}

/**
 * The verdict word, taken only from the engine's own decision
 * (RoundAnalysis.correctDecision, which is evaluateOffside). The UI never
 * re-derives onside or offside from the sign of marginCm. marginCm supplies
 * only the size of the gap.
 */
export function verdictWord(analysis: Pick<RoundAnalysis, 'correctDecision'>): 'Offside' | 'Onside' {
  return analysis.correctDecision === 'offside' ? 'Offside' : 'Onside'
}

/** "Offside by 42 cm", "Onside by 1.20 m" or "Level — onside". */
export function describeVerdict(analysis: Pick<RoundAnalysis, 'correctDecision' | 'marginCm'>): string {
  const word = verdictWord(analysis)
  if (analysis.marginCm === 0) return `Level — ${word.toLowerCase()}`
  return `${word} by ${formatMargin(analysis.marginCm)}`
}

/**
 * One or two sentences on why the call is what it is, written from
 * RoundAnalysis. The engine returns data, and the UI writes the words (CONTRACTS).
 */
export function explainResult(result: RoundResult, receiverId: number): string {
  const { marginCm, reference, secondLastDefenderId, correctDecision } = result.analysis
  const who = `#${receiverId}`
  const distance = formatMargin(marginCm)
  // Which side of the line the receiver was on comes from the engine's verdict.
  const offside = correctDecision === 'offside'
  const level = marginCm === 0 && !offside

  if (reference === 'halfway-line') {
    if (level) return `${who} was exactly on the halfway line. Level counts as onside.`
    return offside
      ? `The second-last defender and the ball were both in ${who}'s own half, so the offside line was the halfway line. ${who} was ${distance} past it.`
      : `${who} was ${distance} inside their own half, where nobody can be offside.`
  }

  const line = reference === 'ball'
    ? 'the ball, which was ahead of the second-last defender'
    : `the second-last defender, #${secondLastDefenderId}`
  if (level) return `${who} was exactly level with ${line}. Level counts as onside.`
  return `${who} was ${distance} ${offside ? 'beyond' : 'behind'} ${line}, when the ball was played.`
}

/** The note shown under every review, so the simplification is never hidden. */
export const MEASUREMENT_NOTE =
  'Measured between marker centers: a simplified model of the law, which uses body parts.'

/** Seconds with two decimals for reaction times, e.g. 1234 → "1.23 s". */
export function formatSeconds(ms: number | null): string {
  return ms === null ? '—' : `${(ms / 1000).toFixed(2)} s`
}

export const MODE_LABEL: Readonly<Record<TimingMode, string>> = {
  standard: 'Standard',
  relaxed: 'Relaxed',
  practice: 'Practice',
}

/** "3 s", "10 s" or "Untimed", for compact mode labels. */
export function modeWindowLabel(mode: TimingMode): string {
  const ms = DECISION_WINDOW_MS[mode]
  return ms === null ? 'Untimed' : `${ms / 1000} s`
}

/** The start-screen line, adapted to the timing mode. */
export function startTagline(mode: TimingMode): string {
  const ms = DECISION_WINDOW_MS[mode]
  const clock = ms === null ? 'No clock.' : `${ms / 1000} seconds.`
  return `${TOTAL_ROUNDS} rounds. ${clock} Every centimeter matters.`
}

/** A one-character mark per round for the results strip and share text (text symbols, not emoji). */
export function resultMark(result: RoundResult): '✓' | '✕' | '–' {
  if (result.answer === 'timeout') return '–'
  return result.correct ? '✓' : '✕'
}

/**
 * The referee rank, from the number of correct calls. These are fixed
 * presentation thresholds. They do not affect points, which come only from
 * scoreRound.
 */
export function refereeRank(stats: GameStats): { title: string; blurb: string } {
  const { correct } = stats
  if (correct === TOTAL_ROUNDS) return { title: 'Elite VAR', blurb: 'A perfect ten. Not a single call overturned.' }
  if (correct >= 8) return { title: 'International referee', blurb: 'Sharp eyes under pressure.' }
  if (correct >= 6) return { title: 'Professional referee', blurb: 'Solid on the clear calls. The tight ones decide matches.' }
  if (correct >= 4) return { title: 'Assistant referee', blurb: 'Keep your eyes on that second-last defender.' }
  return { title: 'Trainee referee', blurb: 'Every VAR starts somewhere. Try practice mode.' }
}

/** Tiers in the order the match plays them. */
export const DIFFICULTY_ORDER: readonly DifficultyTier[] = ['easy', 'medium', 'hard', 'expert']

/**
 * The per-tier record for the results screen, read straight from
 * computeStats().byDifficulty. Nothing is recounted here: the UI only orders
 * and labels the engine's numbers.
 */
export function difficultyBreakdown(stats: GameStats): Array<{ tier: DifficultyTier; label: string; correct: number; total: number }> {
  return DIFFICULTY_ORDER.map(tier => ({ tier, label: DIFFICULTY_LABEL[tier], ...stats.byDifficulty[tier] }))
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
      return `${describeVerdict(result.analysis)}. ${call}. ${result.correct ? 'Correct' : 'Incorrect'}, ${result.points} points.`
    }
    case 'complete':
      return `Full time. Final score ${state.score}.`
  }
}
