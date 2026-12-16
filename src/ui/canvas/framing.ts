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

import type { RoundAnalysis, RoundSetup } from '../../game/contracts'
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

/**
 * Every position the player must be able to see: everyone at the moment of
 * the pass, plus where each run and the ball start, so nobody enters the
 * frame from off-screen during the approach.
 */
export function framedPositions(round: RoundSetup): Position[] {
  const { scenario, passer, supportingAttackers, motions, ballStart } = round
  return [
    scenario.attacker.position,
    scenario.ball.position,
    ballStart,
    passer.position,
    ...supportingAttackers.map(player => player.position),
    ...scenario.defenders.map(player => player.position),
    ...motions.map(motion => motion.start),
  ]
}

/** Extra room around the players in the tightened hard/expert frame, in meters. */
export const TIGHT_PAD_M = 6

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
 * It reads only positions and the tier, never `RoundAnalysis`, so the camera
 * cannot hint at where the offside line is or what the verdict will be
 * (CONTRACTS, P4).
 *
 * - Easy/medium, landscape: the full pitch.
 * - Easy/medium, portrait: the attacking half, expanded so every player and
 *   the ball stay in frame with a 4 m pad.
 * - Hard/expert, both orientations: tightened to the bounding box of all the
 *   players plus 6 m. Close margins get more pixels. The frame is centered on
 *   the group as a whole and always holds the goalkeeper, so it is never
 *   centered on the second-last defender or the line.
 */
export function framePlay(round: RoundSetup, orientation: Orientation): FieldRect {
  const positions = framedPositions(round)
  if (round.difficulty === 'hard' || round.difficulty === 'expert') return tightRect(positions)
  if (orientation === 'landscape') return fullPitchRect()
  return expandToInclude(attackingHalfRect(), positions, PLAYER_PAD_M)
}

/** The bounding box of `positions` plus the tight pad, clamped to the pitch plus its bleed. */
function tightRect(positions: readonly Position[]): FieldRect {
  const [first, ...rest] = positions
  const seed: FieldRect = { minX: first.x, minY: first.y, maxX: first.x, maxY: first.y }
  const box = expandToInclude(seed, rest, 0)
  const pitch = fullPitchRect()
  return {
    minX: Math.max(pitch.minX, box.minX - TIGHT_PAD_M),
    minY: Math.max(pitch.minY, box.minY - TIGHT_PAD_M),
    maxX: Math.min(pitch.maxX, box.maxX + TIGHT_PAD_M),
    maxY: Math.min(pitch.maxY, box.maxY + TIGHT_PAD_M),
  }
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

// ---------------------------------------------------------------------------
// Magnified review (U5b). Used only in 'review', so it may read the analysis.
// ---------------------------------------------------------------------------

/** One horizontal strip of the magnified view, centered on a point of interest. */
export interface ReviewBand {
  /** The strip's area in meters. */
  rect: FieldRect
  /** Its position on the canvas, in CSS px. */
  top: number
  height: number
}

export interface ReviewLayout {
  /** The magnified x-window, in meters. Shared by every band. */
  minX: number
  maxX: number
  /** Uniform scale in CSS px per meter, used for both axes in every band. */
  pxPerMeter: number
  bands: ReviewBand[]
  /** The measured gap as it is drawn on screen, in CSS px. */
  marginPx: number
  /**
   * False when the gap is real (non-zero) but narrower than the screen can
   * show honestly (under MIN_RESOLVABLE_PX). The UI then says so and relies on
   * the measured number instead of claiming centimeter-level visual accuracy.
   */
  resolvable: boolean
}

/** Gaps drawn narrower than this many CSS px are not meaningfully visible. */
export const MIN_RESOLVABLE_PX = 3
/** Space between two bands, in CSS px. */
export const BAND_GAP_PX = 3
/** A point must sit at least this far inside its band, in CSS px. */
const BAND_EDGE_PX = 44

/**
 * The magnified x-window around the offside line and the attacker: three
 * times the gap plus 2.4 m of context, between 3 m and 10 m wide. The
 * y-extent covers the receiver and the reference point.
 */
export function frameReview(analysis: RoundAnalysis, receiver: Position): FieldRect {
  const gap = Math.abs(analysis.marginCm) / 100
  const width = Math.min(10, Math.max(3, gap * 3 + 2.4))
  const centerX = (analysis.offsideLineX + analysis.attackerX) / 2
  const reference = analysis.referencePosition
  return {
    minX: centerX - width / 2,
    maxX: centerX + width / 2,
    minY: Math.min(receiver.y, reference.y),
    maxY: Math.max(receiver.y, reference.y),
  }
}

/**
 * Lays the magnified view out on a `width × height` canvas.
 *
 * The receiver and the player who sets the line can be far apart vertically.
 * One uniform frame around both would barely zoom at all. Instead, the same
 * horizontal window is shown as one strip, or two stacked strips (each
 * centered on one of the two points). Every strip uses the same uniform scale
 * and the same x-mapping, so a vertical line runs straight through both of
 * them and the horizontal gap is drawn exactly to scale.
 */
export function layoutReview(analysis: RoundAnalysis, receiver: Position, width: number, height: number): ReviewLayout {
  const frame = frameReview(analysis, receiver)
  const pxPerMeter = width / (frame.maxX - frame.minX)
  const span = (frame.maxY - frame.minY) * pxPerMeter
  const reference = analysis.referencePosition

  const band = (centerY: number, top: number, bandHeight: number): ReviewBand => {
    const halfMeters = bandHeight / 2 / pxPerMeter
    return {
      rect: { minX: frame.minX, maxX: frame.maxX, minY: centerY - halfMeters, maxY: centerY + halfMeters },
      top,
      height: bandHeight,
    }
  }

  let bands: ReviewBand[]
  if (span + 2 * BAND_EDGE_PX <= height) {
    bands = [band((frame.minY + frame.maxY) / 2, 0, height)]
  } else {
    // The upper point gets the upper strip, so the view keeps the pitch's orientation.
    const half = (height - BAND_GAP_PX) / 2
    const [upper, lower] = receiver.y <= reference.y ? [receiver, reference] : [reference, receiver]
    bands = [band(upper.y, 0, half), band(lower.y, half + BAND_GAP_PX, half)]
  }

  const marginPx = (Math.abs(analysis.marginCm) / 100) * pxPerMeter
  return {
    minX: frame.minX,
    maxX: frame.maxX,
    pxPerMeter,
    bands,
    marginPx,
    resolvable: analysis.marginCm === 0 || marginPx >= MIN_RESOLVABLE_PX,
  }
}

/** Maps a point in meters into a band's screen space (CSS px). */
export function projectToBand(layout: ReviewLayout, band: ReviewBand, position: Position): Position {
  return {
    x: (position.x - layout.minX) * layout.pxPerMeter,
    y: band.top + (position.y - band.rect.minY) * layout.pxPerMeter,
  }
}
