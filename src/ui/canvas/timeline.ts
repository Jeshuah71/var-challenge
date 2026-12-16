/**
 * Animation timelines for the canvas: pure functions of elapsed time.
 *
 * Nothing here touches the DOM or the game state. The canvas render loop asks
 * "where is everyone after N ms?" and draws the answer, so every animation is
 * deterministic and can be unit-tested frame by frame.
 */

import type { RoundAnalysis, RoundSetup } from '../../game/contracts'
import type { Ball, Player, Position } from '../../types/game'

/** Who stands where in one frame. */
export interface ScenePose {
  players: readonly Player[]
  ball: Ball
  receiverId: number
}

// ---------------------------------------------------------------------------
// Approach (U3)
// ---------------------------------------------------------------------------

/**
 * Ease-in-out sine. Players accelerate out of their starting positions and
 * settle into the frozen pass frame, so neither end of the run looks like a jump.
 */
export function easeInOutSine(t: number): number {
  const clamped = Math.min(1, Math.max(0, t))
  return (1 - Math.cos(Math.PI * clamped)) / 2
}

/** Cubic ease-out, for UI motion that should land softly (the review zoom). */
export function easeOutCubic(t: number): number {
  const clamped = Math.min(1, Math.max(0, t))
  return 1 - (1 - clamped) ** 3
}

function lerp(a: Position, b: Position, t: number): Position {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
}

/**
 * Draw order: defenders first, then the other attackers, and the receiver
 * last, so the player being judged is never covered by anyone else.
 */
function drawOrder(players: readonly Player[], receiverId: number): Player[] {
  const rank = (p: Player) => (p.id === receiverId ? 2 : p.team === 'attacker' ? 1 : 0)
  return [...players].sort((a, b) => rank(a) - rank(b))
}

/**
 * Everyone at `progress` (0 → 1) through the approach.
 *
 * At progress ≥ 1 this returns the generator's own Player and Ball objects,
 * not interpolated copies. The frozen frame is therefore exactly the scenario
 * the engine evaluates, with no floating-point drift from `start + (end − start) × 1`.
 */
export function approachPose(round: RoundSetup, progress: number): ScenePose {
  const receiverId = round.scenario.attacker.id
  if (progress >= 1) return poseAtPass(round)

  const t = easeInOutSine(progress)
  const players = round.motions.map(({ player, start }) => ({ ...player, position: lerp(start, player.position, t) }))
  return {
    players: drawOrder(players, receiverId),
    ball: { position: lerp(round.ballStart, round.scenario.ball.position, t) },
    receiverId,
  }
}

/** Everyone at the moment of the pass: the exact evaluated scenario. */
export function poseAtPass(round: RoundSetup): ScenePose {
  const { scenario, passer, supportingAttackers } = round
  const receiverId = scenario.attacker.id
  return {
    players: drawOrder([...scenario.defenders, ...supportingAttackers, passer, scenario.attacker], receiverId),
    ball: scenario.ball,
    receiverId,
  }
}

/**
 * The approach length. Reduced motion skips the run entirely: the round opens
 * on the freeze frame.
 */
export function approachDuration(round: RoundSetup, reducedMotion: boolean): number {
  return reducedMotion ? 0 : round.approachDurationMs
}

// ---------------------------------------------------------------------------
// VAR reveal (U5)
// ---------------------------------------------------------------------------

/**
 * The broadcast sequence after a call, in ms from the start of 'review'.
 * The stages overlap slightly so the lines read as one motion:
 *
 *   0 ─ reference line drops in ─ 260
 *        200 ─ attacker line drops in ─ 460
 *                                460 ─ gap fills between them ─ 760
 *                                                              760 verdict appears
 */
export const REVEAL = {
  referenceStart: 0,
  referenceEnd: 260,
  attackerStart: 200,
  attackerEnd: 460,
  separationStart: 460,
  separationEnd: 760,
  verdictAt: 760,
  total: 900,
} as const

/** Close calls switch to the magnified view this long after the review starts. */
export const AUTO_MAGNIFY_AT_MS = 1300

/** Crossfade between the full view and the magnified view. */
export const MAGNIFY_FADE_MS = 320

export interface RevealStages {
  /** 0 → 1: how far down the pitch each line has been drawn. */
  reference: number
  attacker: number
  /** 0 → 1: how much of the gap between the lines is filled. */
  separation: number
  verdictVisible: boolean
}

const stage = (elapsed: number, start: number, end: number) =>
  easeOutCubic((elapsed - start) / (end - start))

export function revealStages(elapsedMs: number, reducedMotion: boolean): RevealStages {
  // Reduced motion shows the finished analysis at once. Nothing slides in.
  if (reducedMotion || elapsedMs >= REVEAL.total) {
    return { reference: 1, attacker: 1, separation: 1, verdictVisible: true }
  }
  return {
    reference: stage(elapsedMs, REVEAL.referenceStart, REVEAL.referenceEnd),
    attacker: stage(elapsedMs, REVEAL.attackerStart, REVEAL.attackerEnd),
    separation: stage(elapsedMs, REVEAL.separationStart, REVEAL.separationEnd),
    verdictVisible: elapsedMs >= REVEAL.verdictAt,
  }
}

/**
 * When the magnified view is offered automatically (CONTRACTS: |marginCm| < 100
 * or a hard/expert tier). Players can still open it on any round.
 */
export function isCloseCall(analysis: RoundAnalysis, difficulty: RoundSetup['difficulty']): boolean {
  return Math.abs(analysis.marginCm) < 100 || difficulty === 'hard' || difficulty === 'expert'
}
