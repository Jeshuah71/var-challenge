/**
 * Presentation-only sizing for player markers and the ball.
 *
 * The human draw functions use fixed sizes in world px (drawPlayer: radius 16,
 * drawBall: radius 8). On a small canvas those shrink below comfortable
 * reading size. The scene can draw a marker scaled *about its own center*,
 * which makes it bigger on screen without moving its center by a single
 * centimeter. This module decides how much scaling is safe.
 *
 * No position is ever changed here. Only the drawn size changes.
 */

import type { RoundSetup } from '../../game/contracts'
import type { Position } from '../../types/game'

/** drawPlayer's radius (16) plus half its 2.5 px outline, in world px. */
export const PLAYER_RADIUS_WORLD = 16 + 1.25
/** drawBall's radius, in world px. */
export const BALL_RADIUS_WORLD = 8
/** Approximate half-width of drawPlayer's single-digit "bold 14px Arial" number. */
const DIGIT_HALF_WIDTH_WORLD = 4.5

/** Below this on-screen radius (CSS px) shirt numbers get hard to read. */
export const TARGET_RADIUS_CSS = 13
/** Never inflate a marker beyond this factor, even on a tiny canvas. */
const MAX_PLAYER_SCALE = 1.5
/** Clear space kept between two enlarged markers at their closest, in world px. */
const MIN_GAP_WORLD = 6
/** The ball never shrinks below this fraction of its drawn size. */
const MIN_BALL_SCALE = 0.55

const WORLD_PX_PER_M = 10

/**
 * The closest two players ever get during the approach, in world px.
 *
 * Every player moves in a straight line, and all of them share the same eased
 * progress t. So the gap between two players is |Δ(t)| with
 * Δ(t) = Δ₀ + (Δ₁ − Δ₀)·t, a line in t. Its minimum on [0, 1] has a closed
 * form, so there is no need to sample frames.
 */
export function minimumSeparationWorld(round: RoundSetup): number {
  const paths = round.motions.map(({ player, start }) => ({ start, end: player.position }))
  let min = Infinity
  for (let i = 0; i < paths.length; i++) {
    for (let j = i + 1; j < paths.length; j++) {
      min = Math.min(min, closestApproach(paths[i], paths[j]))
    }
  }
  return min * WORLD_PX_PER_M
}

function closestApproach(a: { start: Position; end: Position }, b: { start: Position; end: Position }): number {
  const d0x = a.start.x - b.start.x
  const d0y = a.start.y - b.start.y
  const vx = a.end.x - b.end.x - d0x
  const vy = a.end.y - b.end.y - d0y
  const speed = vx * vx + vy * vy
  // Project the starting offset onto the relative motion, then clamp to the run.
  const t = speed === 0 ? 0 : Math.min(1, Math.max(0, -(d0x * vx + d0y * vy) / speed))
  return Math.hypot(d0x + vx * t, d0y + vy * t)
}

/**
 * How much to enlarge every player marker this round.
 *
 * - It aims for TARGET_RADIUS_CSS on screen.
 * - It never shrinks a marker (≥ 1).
 * - It never makes two markers touch at their closest approach. This is the
 *   "where spacing permits" rule.
 */
export function playerMarkerScale(viewScale: number, minSeparationWorld: number): number {
  if (viewScale <= 0) return 1
  const wanted = TARGET_RADIUS_CSS / (PLAYER_RADIUS_WORLD * viewScale)
  const spacingCap = (minSeparationWorld - MIN_GAP_WORLD) / (2 * PLAYER_RADIUS_WORLD)
  return Math.max(1, Math.min(wanted, spacingCap, MAX_PLAYER_SCALE))
}

/**
 * Ball size relative to drawBall's own size.
 *
 * The generator places the passer 1–2 m behind the ball (contract), closer
 * than a marker's radius plus the ball's. When it is very close, the ball
 * would cover the passer's shirt number, so it is drawn slightly smaller, just
 * enough that its edge stops beside the digit. Its center never moves.
 */
export function ballScale(round: RoundSetup, playerScale: number): number {
  const passer = round.passer.position
  const ball = round.scenario.ball.position
  const distance = Math.hypot(ball.x - passer.x, ball.y - passer.y) * WORLD_PX_PER_M
  const room = distance - DIGIT_HALF_WIDTH_WORLD * playerScale - 2
  return Math.min(1, Math.max(MIN_BALL_SCALE, room / BALL_RADIUS_WORLD))
}
