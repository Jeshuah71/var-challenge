/**
 * Camera framing for the game canvas: pure geometry with no DOM and no React.
 *
 * The human-authored draw functions always draw in a fixed "world" space of
 * 1050 × 680 logical pixels (10 px per meter, see src/utils/coordinates.ts).
 * This module decides which part of that world the player sees and how it maps
 * onto a canvas of any CSS size. The draw code never needs to know.
 *
 *   meters ──(×10, coordinates.ts)──▶ world px ──(ViewTransform)──▶ CSS px ──(×DPR)──▶ device px
 */

import type { RoundSetup } from '../../game/contracts'
import { HALFWAY_LINE } from '../../engine/offside'
import type { Position } from '../../types/game'
import {
  CANVAS_WIDTH,
  FIELD_LENGTH,
  FIELD_WIDTH,
} from '../../utils/coordinates'

/** An axis-aligned rectangle on the pitch, in meters. */
export interface FieldRect {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

export type Orientation = 'landscape' | 'portrait'

/** A uniform scale plus a translation, mapping world px to CSS px. */
export interface ViewTransform {
  scale: number
  tx: number
  ty: number
}

/**
 * Extra grass shown around the pitch, in meters. Without it the touchlines
 * would sit exactly on the canvas edge and look clipped.
 */
export const PITCH_BLEED_M = 2.5

/** Padding around every player in the portrait frame (CONTRACTS: "plus a 4 m pad"). */
export const PLAYER_PAD_M = 4

/**
 * Below this width/height ratio the canvas box is treated as portrait.
 * The landscape box is ≈ 1.5 and the portrait box is ≈ 0.88, so 1.2 sits
 * safely between them and never flickers between modes.
 */
const PORTRAIT_RATIO_THRESHOLD = 1.2

/** Meters → world pixels. Both axes share one factor (1050 px / 105 m). */
const WORLD_PX_PER_M = CANVAS_WIDTH / FIELD_LENGTH

/** The whole pitch plus bleed. Used in landscape and before a round exists. */
export function fullPitchRect(): FieldRect {
  return {
    minX: -PITCH_BLEED_M,
    minY: -PITCH_BLEED_M,
    maxX: FIELD_LENGTH + PITCH_BLEED_M,
    maxY: FIELD_WIDTH + PITCH_BLEED_M,
  }
}

/**
 * The attacking half (x ≥ 45 m keeps the halfway line in view) with bleed on
 * the touchlines and goal line. This is the portrait starting frame.
 */
export function attackingHalfRect(): FieldRect {
  return {
    minX: HALFWAY_LINE - 7.5,
    minY: -PITCH_BLEED_M,
    maxX: FIELD_LENGTH + PITCH_BLEED_M,
    maxY: FIELD_WIDTH + PITCH_BLEED_M,
  }
}

/** Every position the player must be able to see at the moment of the pass. */
function framedPositions(round: RoundSetup): Position[] {
  const { scenario, passer, supportingAttackers } = round
  return [
    scenario.attacker.position,
    scenario.ball.position,
    passer.position,
    ...supportingAttackers.map(player => player.position),
    ...scenario.defenders.map(player => player.position),
  ]
}

/** Grows `rect` until it contains every position plus `pad` meters around it. */
export function expandToInclude(rect: FieldRect, positions: readonly Position[], pad: number): FieldRect {
  return positions.reduce<FieldRect>(
    (acc, { x, y }) => ({
      minX: Math.min(acc.minX, x - pad),
      minY: Math.min(acc.minY, y - pad),
      maxX: Math.max(acc.maxX, x + pad),
      maxY: Math.max(acc.maxY, y + pad),
    }),
    rect,
  )
}

/**
 * The play view during 'approach' and 'decision'.
 *
 * It reads only positions, never `RoundAnalysis`, so the camera cannot hint
 * at where the offside line is or what the verdict will be (CONTRACTS, P4).
 *
 * - Landscape: the full pitch.
 * - Portrait: the attacking half, expanded so the receiver, passer, ball,
 *   supporting attackers and every defender stay in frame with a 4 m pad.
 */
export function framePlay(round: RoundSetup, orientation: Orientation): FieldRect {
  if (orientation === 'landscape') return fullPitchRect()
  return expandToInclude(attackingHalfRect(), framedPositions(round), PLAYER_PAD_M)
}

/** The frame to use when there is no round yet (the 'ready' screen). */
export function frameIdle(orientation: Orientation): FieldRect {
  return orientation === 'landscape' ? fullPitchRect() : attackingHalfRect()
}

/** Chooses the orientation from the measured canvas box. */
export function orientationFor(width: number, height: number): Orientation {
  if (width <= 0 || height <= 0) return 'landscape'
  return width / height < PORTRAIT_RATIO_THRESHOLD ? 'portrait' : 'landscape'
}

/**
 * Fits `rect` inside a viewport of `width × height` CSS px with one uniform
 * scale, centered ("letterboxed"). Uniform scaling matters: it keeps circles
 * round and keeps the generator's 3.5 m player separation visible on screen.
 * Any spare space shows more grass rather than empty bars.
 */
export function fitView(rect: FieldRect, width: number, height: number): ViewTransform {
  const worldX = rect.minX * WORLD_PX_PER_M
  const worldY = rect.minY * WORLD_PX_PER_M
  const worldW = (rect.maxX - rect.minX) * WORLD_PX_PER_M
  const worldH = (rect.maxY - rect.minY) * WORLD_PX_PER_M
  if (worldW <= 0 || worldH <= 0 || width <= 0 || height <= 0) return { scale: 1, tx: 0, ty: 0 }

  const scale = Math.min(width / worldW, height / worldH)
  return {
    scale,
    tx: (width - worldW * scale) / 2 - worldX * scale,
    ty: (height - worldH * scale) / 2 - worldY * scale,
  }
}

/** Maps a point in meters to CSS px through a view. Used by tests and overlays. */
export function projectToView(view: ViewTransform, position: Position): Position {
  return {
    x: position.x * WORLD_PX_PER_M * view.scale + view.tx,
    y: position.y * WORLD_PX_PER_M * view.scale + view.ty,
  }
}
