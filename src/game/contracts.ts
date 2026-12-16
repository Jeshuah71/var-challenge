/**
 * Shared contracts between the game engine (src/game, Codex) and the
 * frontend (src/ui, Claude Code).
 *
 * This file is FROZEN. It mirrors engineering/CONTRACTS.md (revision 2.1),
 * which also documents the behavioural rules these types rely on. Change it
 * only through an agreed entry in engineering/HANDOFF.md.
 */

import type { Decision, Player, Position, Scenario } from '../types/game'

export const TOTAL_ROUNDS = 10

export type TimingMode = 'standard' | 'relaxed' | 'practice'

/** Decision window per timing mode, in ms. `null` means untimed. */
export const DECISION_WINDOW_MS: Readonly<Record<TimingMode, number | null>> = {
  standard: 3000,
  relaxed: 10000,
  practice: null,
}

export const DEFAULT_TIMING_MODE: TimingMode = 'standard'

export type DifficultyTier = 'easy' | 'medium' | 'hard' | 'expert'

/** Pseudo-random source. Same seed → same sequence. */
export interface Rng {
  next(): number                          // [0, 1)
  int(min: number, max: number): number   // inclusive integers, used for centimeters
  pick<T>(items: readonly T[]): T
  chance(probability: number): boolean
}

/** A player's approach. The player starts at `start` and ends at `player.position` (the pass). */
export interface PlayerMotion {
  player: Player
  start: Position
}

export interface RoundSetup {
  roundIndex: number               // 0-based
  difficulty: DifficultyTier
  scenario: Scenario               // scenario.id === roundIndex + 1
  passer: Player                   // team 'attacker', 1–2 m behind scenario.ball
  supportingAttackers: Player[]    // always onside (marginCm ≤ −100); may be empty
  motions: PlayerMotion[]          // exactly one per rendered player
  ballStart: Position
  approachDurationMs: number       // a suggestion; the UI owns easing
}

/** Which input set the offside line. On a tie: defender > ball > halfway. */
export type ReferenceSource = 'second-last-defender' | 'ball' | 'halfway-line'

export interface RoundAnalysis {
  correctDecision: Decision        // === evaluateOffside(scenario)
  offsideLineX: number             // === getOffsideLine(scenario.defenders, scenario.ball)
  attackerX: number
  marginCm: number                 // integer: cm(attackerX) − cm(offsideLineX). > 0 ⇔ offside, 0 = level
  reference: ReferenceSource
  referencePosition: Position      // that defender or the ball; for halfway: { x: HALFWAY_LINE, y: attacker.y }
  secondLastDefenderId: number
}

export type GamePhase = 'ready' | 'approach' | 'decision' | 'review' | 'complete'
export type PlayerAnswer = Decision | 'timeout'

export interface RoundResult {
  roundIndex: number
  difficulty: DifficultyTier
  answer: PlayerAnswer
  correct: boolean                 // timeout counts as incorrect
  reactionMs: number | null        // null on timeout
  points: number
  analysis: RoundAnalysis
}

export interface GameState {
  phase: GamePhase
  seed: string
  timingMode: TimingMode
  roundIndex: number
  roundKey: number                 // increases every time a round enters 'approach' (START, NEXT_ROUND, RESTART)
  round: RoundSetup | null         // null only in 'ready'
  decisionStartedAt: number | null // set on APPROACH_COMPLETE
  results: RoundResult[]           // the latest entry is the round under review
  score: number
}

export type GameEvent =
  | { type: 'START'; seed: string; timingMode: TimingMode } // valid in 'ready' | 'complete'
  | { type: 'APPROACH_COMPLETE'; roundKey: number; at: number }          // 'approach' → 'decision'
  | { type: 'DECIDE'; roundKey: number; decision: Decision; at: number } // 'decision' → 'review'
  | { type: 'TIMEOUT'; roundKey: number; at: number }                    // 'decision' → 'review' once the window has elapsed
  | { type: 'NEXT_ROUND' }                                  // 'review' → 'approach', or 'complete' after round 10
  | { type: 'RESTART' }                                     // any phase except 'ready' → round 0, same seed and mode
  | { type: 'RESET' }                                       // → 'ready'; keeps seed and mode as defaults

export interface TierStats { correct: number; total: number }

export interface GameStats {
  correct: number
  total: number
  accuracy: number                 // 0..1
  score: number
  averageReactionMs: number | null // answered rounds only
  fastestCorrectMs: number | null
  bestStreak: number
  timeouts: number
  closestCorrectCm: number | null  // smallest |marginCm| answered correctly
  byDifficulty: Record<DifficultyTier, TierStats>
}
