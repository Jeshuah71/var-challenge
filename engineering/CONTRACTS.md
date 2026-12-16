# Shared Contracts

Status: **REVISION 2.1 — APPROVED 2026-12-15.** Revision 2 was approved with
decisions O1–O4. Revision 2.1 adds the Gate 1 requirements: stale-event
protection via `roundKey`, early `TIMEOUT` events ignored, no duplicate scoring,
and close calls distinguishable without revealing the answer.
The `contracts.ts` block below is the content of `src/game/contracts.ts`. The
file is now **frozen**: changes need a `HANDOFF.md` entry agreed by the other
agent and the human.

Human-owned types in `src/types/game.ts` (`Position`, `Player`, `Ball`,
`Scenario`, `Decision`) are reused unchanged.

## Conventions

- **Units.** Domain coordinates are meters (as the engine expects). The generator
  works in **integer centimeters** and converts once with `cm / 100`. Every generated
  coordinate satisfies `Math.round(v * 100) / 100 === v`.
- **Direction.** Attack toward `x = 105`, as the engine assumes.
- **Source of truth.** Verdicts come **only** from `evaluateOffside`. The offside
  line comes only from `getOffsideLine`. Nothing in `src/game` or `src/ui`
  re-derives them.
- **Distance.** Distance is an **integer `marginCm`**, computed from centimeter values,
  so it is exact. The UI formats it from `marginCm` only. It never subtracts floats.
- **Purity.** Everything in `src/game/**` is pure and deterministic. There is no
  `Math.random`, `Date`, DOM or React. `createSeed` receives its randomness as a parameter.
- **Time.** Timestamps (`at`, `now`) are `performance.now()` milliseconds supplied by the UI.
- **Timing mode.** Timing mode affects only the decision window and scoring. It is
  **not** an input to `generateRound`, so the type signature itself guarantees it
  cannot affect scenarios.
- **Ids.** Player ids are unique across all players rendered in a round. They are
  also the shirt numbers (1–99).

## `src/game/contracts.ts`

```ts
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
```

## Function signatures (Codex, `src/game/`)

```ts
// rng.ts
export function createRng(seed: string): Rng
// seed.ts
export function normalizeSeed(input: string): string | null   // trim, uppercase, /^[A-Z0-9]{4,12}$/
export function createSeed(random: () => number): string      // 6 chars, no 0/O/1/I
export function parseTimingMode(input: string | null): TimingMode | null
// difficulty.ts
export function difficultyForRound(roundIndex: number): DifficultyTier
// generator.ts — depends only on (seed, roundIndex)
export function generateRound(seed: string, roundIndex: number): RoundSetup
// analysis.ts — wraps the human engine and never reimplements it
export function analyzeScenario(scenario: Scenario): RoundAnalysis
// scoring.ts
export function scoreRound(input: {
  correct: boolean
  reactionMs: number | null
  timingMode: TimingMode
  difficulty: DifficultyTier
}): number
// stats.ts
export function computeStats(results: readonly RoundResult[]): GameStats
// machine.ts
export function createInitialState(seed: string, timingMode?: TimingMode): GameState
export function gameReducer(state: GameState, event: GameEvent): GameState
/** null when the mode is untimed; 0 outside 'decision'; otherwise clamped to ≥ 0. */
export function getRemainingMs(state: GameState, now: number): number | null
```

### Behavioural rules

1. `gameReducer` never throws because of user input or event timing. An event that does not apply to the current phase returns the
   **same** state object. The only exception is the internal invariant violation in rule 6, which signals a generator bug.
   The property tests exclude it, and it must surface loudly rather than be caught.
2. **Stale events.** `APPROACH_COMPLETE`, `DECIDE` and `TIMEOUT` carry the `roundKey` the UI read when it
   scheduled them. If `event.roundKey !== state.roundKey`, the event is a no-op. This covers a timer or animation callback from
   an earlier round, or from before a `RESTART`, landing in a later round with the same phase. A `DECIDE` or `TIMEOUT` with
   `at < decisionStartedAt` is also a no-op.
3. **Timeouts.** A `TIMEOUT` is a no-op in practice mode, and also when it arrives **early** (`at − decisionStartedAt < window`).
   An early timeout never ends a round. In timed modes, a `DECIDE` with `at − decisionStartedAt ≥ window` is recorded as `'timeout'`.
4. **No duplicate scoring.** A round is scored exactly once, on the `'decision' → 'review'` transition, by appending one
   `RoundResult`. After that, the phase is `'review'`, so a second `DECIDE`/`TIMEOUT` (double tap, or a key press racing the timer)
   is a no-op. `NEXT_ROUND` is valid only in `'review'`, so a double click cannot skip a round. Reducer tests assert
   after every event:
   - `results.length` is `roundIndex` during `'approach'`/`'decision'`, `roundIndex + 1` during `'review'`, and `TOTAL_ROUNDS` when `'complete'`.
   - `score === sum(results.points)`.
5. `reactionMs = at − decisionStartedAt`. It is recorded in every mode, including practice.
6. `analyzeScenario` throws if `(marginCm > 0) !== (correctDecision === 'offside')`. That can only happen with
   input that is not centimeter-precise, so it signals a generator bug and must never be hidden.
7. The generator picks an intended verdict and band, builds the round in centimeters, then **confirms it with the engine**.
   If the engine disagrees, the generator retries deterministically (with a bounded number of attempts). It never nudges positions to force a result.
8. Generator invariants, checked over **≥ 1,000 seeds × 10 rounds**:
   - intended verdict === engine verdict
   - every coordinate is centimeter-precise and lies inside 0–105 × 0–68
   - unique ids
   - every pair of player centers is at least 3.5 m apart (markers are 3.2 m across, so they never overlap)
   - the ball's center is at least 2.5 m from every player except the passer, so the ball never covers the receiver or a defender
   - exactly one motion per rendered player
   - supporting attackers are onside by ≥ 1 m
   - `|marginCm|` falls within the tier band
   - offside rate is 40–60 % overall
   - every tier and every `ReferenceSource` appears
9. Proposed tier bands by round (Codex may tune these and must document the final values in `STATUS.md`):

| Tier | Rounds | \|marginCm\| |
|---|---|---|
| easy | 1–3 | 200–500 |
| medium | 4–6 | 75–199 |
| hard | 7–8 | 25–74 |
| expert | 9–10 | 0–24 (includes exact level) |

10. Scoring (approved, O1): a correct answer earns a tier base
   (100 / 150 / 200 / 250) plus a speed bonus. The bonus is up to 50 % of base in standard mode,
   up to 25 % in relaxed mode, and nothing in practice mode. A wrong answer or a timeout scores 0.

## UI-side contracts (Claude, informational)

```ts
// src/ui/canvas/framing.ts — pure geometry, unit-tested
export interface FieldRect { minX: number; minY: number; maxX: number; maxY: number } // meters
export type Orientation = 'landscape' | 'portrait'
/** Play view. Uses only positions, never the analysis, so framing cannot hint at the answer. */
export function framePlay(round: RoundSetup, orientation: Orientation): FieldRect
/** Magnified review. Applies only in the 'review' phase. */
export function frameReview(round: RoundSetup, analysis: RoundAnalysis, orientation: Orientation): FieldRect

// src/ui/share.ts
export function buildShareUrl(base: string, seed: string, mode: TimingMode): string // ?seed=K7Q2MX&mode=standard
export function buildShareText(input: { seed: string; timingMode: TimingMode; stats: GameStats; results: readonly RoundResult[] }): string
```

- **Landscape:** the full pitch.
- **Portrait framing:**
  - It starts from the attacking half (x ≥ 45 m, so the halfway line is always in view).
  - It expands to include the final positions of the receiver, passer, ball, supporting attackers and **all** defenders, plus a 4 m pad.
  - The scale is uniform, and the result is letterboxed into the canvas.
- **Magnified review:**
  - It is used when `|marginCm| < 100` or the tier is `hard`/`expert`.
  - It frames the offside line, the attacker and `referencePosition`.
  - It shows the distance from `marginCm`. A level position shows "Level — onside".
- **Measurement point (O2):** the VAR lines and distance use each player's center. The review draws center crosshairs, and the copy says so.
- **Magnified rendering (O3/O4):** the magnified view draws players with `drawReviewMarker.ts` at a constant screen size and adds a
  Claude-owned line overlay. `drawPlayer.ts` and `drawVARLines.ts` are used unchanged everywhere else.
- **Close calls stay readable without revealing the answer.** During `'approach'` and `'decision'`:
  - The UI draws no VAR lines, shading, distance, or highlight on the second-last defender.
  - Every defender is drawn the same way, except the goalkeeper's color.
  - `framePlay` may tighten the view for `hard`/`expert` rounds, using only the tier and positions. The frame always contains
    the receiver and **all** defenders, and it is never centered on the second-last defender or the line.
  - Scaling is uniform, so the generator's 3.5 m separation keeps every marker distinct on screen.
- **Explanation copy** is written in the UI from `RoundAnalysis`. The engine returns data, not text.
