/**
 * The precision strip (C7-01): a synchronized close-up shown under the pitch
 * during hard and expert rounds, so centimeter margins can be judged before
 * the call.
 *
 * Fairness rules this module enforces by construction:
 * - Its inputs are positions only: the receiver, every defender and the ball.
 *   It never receives RoundAnalysis, so the verdict, the offside line and
 *   the deciding reference cannot influence what it shows.
 * - The window is centered on the receiver, the player being judged, whom
 *   the player already sees ringed on the pitch.
 * - Every outfield defender gets the same marker; only the goalkeeper keeps
 *   its color, exactly as on the pitch.
 * - One horizontal mapping (CSS px per centimeter) is shared by every lane,
 *   so a 1 cm difference between any two objects is the same number of
 *   pixels wherever they are drawn.
 */

import { HALFWAY_LINE } from '../../engine/offside'
import type { RoundSetup } from '../../game/contracts'
import type { Player, Position } from '../../types/game'

/** The fairness floor: at least 3 CSS px for every centimeter. */
export const PRECISION_MIN_PX_PER_CM = 3
/** Wider screens show up to ±90 cm around the receiver, above the floor. */
const TARGET_WINDOW_CM = 180
/** The neutral grid, anchored to absolute pitch positions (multiples of 10 cm). */
export const GRID_STEP_CM = 10

export type PrecisionLane = 'defenders' | 'receiver' | 'reference'
export type PrecisionKind = 'receiver' | 'defender' | 'goalkeeper' | 'ball' | 'halfway'

export interface PrecisionItem {
  kind: PrecisionKind
  /** "#9", "#4", "Ball" or "Halfway". Never a distance. */
  label: string
  lane: PrecisionLane
  /** Position in meters. */
  x: number
  /** CSS px on the canvas, or null when the item is outside the window. */
  screenX: number | null
  /** Which edge an off-screen item is beyond. */
  side: 'left' | 'right' | null
  /** Sub-row inside the defenders lane, so close markers never overlap. */
  row: 0 | 1
}

export interface PrecisionLayout {
  /** The band's top edge and height on the canvas, in CSS px. */
  top: number
  height: number
  /** The drawable x-range of the lanes, in CSS px. */
  plotLeft: number
  plotRight: number
  /** The shared scale. Always ≥ PRECISION_MIN_PX_PER_CM. */
  pxPerCm: number
  /** The receiver's x, in meters: the window's center. */
  centerX: number
  lanes: Record<PrecisionLane, { top: number; height: number }>
  items: PrecisionItem[]
  /** Screen x of every grid line inside the window. */
  gridX: number[]
}

/** Only these tiers get the strip: the margins elsewhere are visible on the pitch itself. */
export function usesPrecision(round: Pick<RoundSetup, 'difficulty'>): boolean {
  return round.difficulty === 'hard' || round.difficulty === 'expert'
}

/** Height of the band reserved at the bottom of the canvas, in CSS px. */
export function precisionBandHeight(width: number): number {
  return width < 640 ? 112 : 124
}

const GUTTER = { narrow: 40, wide: 64 }
const EDGE_PAD = 14
/** Two defender markers closer than this (CSS px) go on separate sub-rows. */
const DEFENDER_SPACING_PX = 28

export interface PrecisionInput {
  receiver: Player
  defenders: readonly Player[]
  ball: Position
}

/** Everyone the strip shows, at the moment of the pass. Positions only. */
export function precisionInput(round: RoundSetup): PrecisionInput {
  return { receiver: round.scenario.attacker, defenders: round.scenario.defenders, ball: round.scenario.ball.position }
}

export function layoutPrecision(input: PrecisionInput, width: number, canvasHeight: number): PrecisionLayout {
  const height = precisionBandHeight(width)
  const top = canvasHeight - height
  const gutter = width < 640 ? GUTTER.narrow : GUTTER.wide
  const plotLeft = gutter
  const plotRight = width - EDGE_PAD
  const plotWidth = plotRight - plotLeft
  const pxPerCm = Math.max(PRECISION_MIN_PX_PER_CM, plotWidth / TARGET_WINDOW_CM)
  const centerX = input.receiver.position.x
  const centerCm = Math.round(centerX * 100)
  const plotCenter = plotLeft + plotWidth / 2

  // The shared horizontal transform, identical for every lane. Like the
  // engine's marginCm, it works in integer centimeters (every generated
  // coordinate is centimeter-precise), so a 1 cm gap is exactly pxPerCm
  // pixels with no floating-point drift from subtracting meters.
  const toScreen = (x: number) => plotCenter + (Math.round(x * 100) - centerCm) * pxPerCm
  const place = (x: number) => {
    const screen = toScreen(x)
    if (screen < plotLeft) return { screenX: null, side: 'left' as const }
    if (screen > plotRight) return { screenX: null, side: 'right' as const }
    return { screenX: screen, side: null }
  }

  // Lanes, top to bottom: defenders, receiver, ball/halfway. They touch, so
  // center ticks in neighboring lanes meet edge to edge, like a vernier scale.
  const titleRow = 20
  const defendersHeight = height - titleRow - 2 * 26 - 6
  const lanes: PrecisionLayout['lanes'] = {
    defenders: { top: top + titleRow, height: defendersHeight },
    receiver: { top: top + titleRow + defendersHeight, height: 26 },
    reference: { top: top + titleRow + defendersHeight + 26, height: 26 },
  }

  const items: PrecisionItem[] = []
  items.push({ kind: 'receiver', label: `#${input.receiver.id}`, lane: 'receiver', x: centerX, ...place(centerX), row: 0 })

  // Defenders sorted by x, so the sub-row choice depends only on positions.
  const defenders = [...input.defenders].sort((a, b) => a.position.x - b.position.x || a.id - b.id)
  let lastOnRow: [number, number] = [-Infinity, -Infinity]
  for (const defender of defenders) {
    const placed = place(defender.position.x)
    let row: 0 | 1 = 0
    if (placed.screenX !== null) {
      row = placed.screenX - lastOnRow[0] >= DEFENDER_SPACING_PX ? 0 : 1
      lastOnRow = row === 0 ? [placed.screenX, lastOnRow[1]] : [lastOnRow[0], placed.screenX]
    }
    items.push({
      kind: defender.isGoalkeeper ? 'goalkeeper' : 'defender',
      label: `#${defender.id}`,
      lane: 'defenders',
      x: defender.position.x,
      ...placed,
      row,
    })
  }

  items.push({ kind: 'ball', label: 'Ball', lane: 'reference', x: input.ball.x, ...place(input.ball.x), row: 0 })
  items.push({ kind: 'halfway', label: 'Halfway', lane: 'reference', x: HALFWAY_LINE, ...place(HALFWAY_LINE), row: 0 })

  // Grid lines at absolute multiples of 10 cm. They depend on where the
  // window sits, never on any player except the receiver at its center.
  const halfWindowCm = plotWidth / 2 / pxPerCm
  const gridX: number[] = []
  const first = Math.ceil((centerCm - halfWindowCm) / GRID_STEP_CM) * GRID_STEP_CM
  for (let cm = first; cm <= centerCm + halfWindowCm; cm += GRID_STEP_CM) gridX.push(toScreen(cm / 100))

  return { top, height, plotLeft, plotRight, pxPerCm, centerX, lanes, items, gridX }
}
