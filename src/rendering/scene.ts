/**
 * Composes one frame of the game canvas.
 *
 * Draw order (back to front):
 *   run-off grass → pitch (human drawPitch) → turf finish → VAR lines (review only)
 *   → pass line + receiver marker → players (human drawPlayer) → ball (human drawBall)
 *   → magnified review on top (review only, crossfaded in)
 *
 * The human primitives draw in a fixed 1050 × 680 "world" space and are called
 * unchanged. This file only sets the transform around them. It maps world px
 * to the canvas through the camera view, then multiplies by devicePixelRatio,
 * so every line is drawn at device resolution and stays sharp on high-DPI screens.
 */

import type { GamePhase, RoundAnalysis, RoundSetup } from '../game/contracts'
import type { Ball, Player, Position } from '../types/game'
import { projectToBand, type ReviewBand, type ReviewLayout, type ViewTransform } from '../ui/canvas/framing'
import type { PrecisionItem, PrecisionLayout } from '../ui/canvas/precision'
import { poseAtPass, type RevealStages, type ScenePose } from '../ui/canvas/timeline'
import { CANVAS_HEIGHT, CANVAS_WIDTH, metersToPixelsX, metersToPixelsY } from '../utils/coordinates'
import { drawBall } from './drawBall'
import { drawPitch } from './drawPitch'
import { drawPlayer } from './drawPlayer'
import {
  drawChip,
  drawMeasurementOverlay,
  drawReviewMarker,
  drawScaleBar,
  type ReviewMarkerKind,
} from './drawReviewMarker'
import { drawVARLines } from './drawVARLines'

export type { ScenePose }

export interface SceneReview {
  analysis: RoundAnalysis
  reveal: RevealStages
  /** 0 = full view, 1 = magnified view, in between while crossfading. */
  magnify: number
  layout: ReviewLayout | null
  distanceLabel: string
}

export interface SceneInput {
  /** Canvas size in CSS px. The backing store is this size × dpr. */
  width: number
  height: number
  dpr: number
  view: ViewTransform
  phase: GamePhase
  round: RoundSetup | null
  /** Defaults to everyone at the moment of the pass. */
  pose?: ScenePose
  /** Drawn-size factors from ui/canvas/markers.ts. Centers never move. */
  playerScale?: number
  ballScale?: number
  /** Present only in 'review'. */
  review?: SceneReview
  /** The precision strip for hard/expert rounds (ui/canvas/precision.ts). Positions only. */
  precision?: PrecisionLayout | null
}

/** Grass outside the touchlines: one step darker than the pitch stripes. */
export const RUN_OFF_COLOR = '#1b6a2c'

/** drawPitch's two stripe colors and stripe width, reused for the magnified grass. */
const STRIPE_COLORS = ['#238636', '#2a9442'] as const
const STRIPE_WIDTH_M = 10.5

/** Calmer saturation applied over the turf (see drawTurfFinish). */
const TURF_SATURATION = 'hsl(135 36% 50%)'

/** World px of run-off covered by the turf finish on every side. Larger than any camera bleed. */
const TURF_OVERSCAN = 200

/** World px. The receiver ring sits just outside drawPlayer's 16 px marker. */
const RECEIVER_RING_RADIUS = 25

/** Half-width (world px) of the strip revealed around each VAR line. drawVARLines strokes at 3 px. */
const LINE_REVEAL_HALF_WIDTH = 2.5

export function drawScene(ctx: CanvasRenderingContext2D, input: SceneInput): void {
  const { width, height, dpr, view, phase, round, review } = input
  const playerScale = input.playerScale ?? 1
  const ballScale = input.ballScale ?? 1

  // 1. Run-off grass fills the whole canvas, including any letterbox space.
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.globalAlpha = 1
  ctx.fillStyle = RUN_OFF_COLOR
  ctx.fillRect(0, 0, width, height)

  // 2. From here on, draw in world px. One transform does both jobs:
  //    camera (scale + translate) and device pixel ratio.
  ctx.setTransform(dpr * view.scale, 0, 0, dpr * view.scale, dpr * view.tx, dpr * view.ty)
  drawPitch(ctx)
  drawTurfFinish(ctx)

  // Players are hidden on the start and results screens. The pitch alone is the backdrop.
  if (!round || phase === 'ready' || phase === 'complete') return

  // 3. The VAR lines exist only in 'review'. Before it, nothing on the canvas
  //    may hint at the line or the verdict (CONTRACTS, rule 13).
  if (phase === 'review' && review) drawRevealedLines(ctx, round, review)

  const pose = input.pose ?? poseAtPass(round)
  const receiver = pose.players.find(player => player.id === pose.receiverId)
  if (receiver) {
    if (phase !== 'review') drawPassLine(ctx, pose.ball, receiver, playerScale)
    drawReceiverMarker(ctx, receiver, playerScale)
  }
  for (const player of pose.players) {
    scaledAbout(ctx, player.position, playerScale, () => drawPlayer(ctx, player))
  }
  // The ball goes last: it can be the offside reference, so it must stay fully visible.
  scaledAbout(ctx, pose.ball.position, ballScale, () => drawBall(ctx, pose.ball))

  // 4. The precision strip, in screen space at the bottom of the canvas. It
  //    shows positions on a shared scale and nothing else: no lines, no
  //    distances and no verdict, so it is safe before the call.
  if (input.precision) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    drawPrecisionStrip(ctx, input.precision, width, phase === 'approach')
  }

  // 5. The magnified review is drawn in screen space on top, crossfaded in.
  if (phase === 'review' && review?.layout && review.magnify > 0) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.globalAlpha = review.magnify
    drawMagnified(ctx, round, review, review.layout, width, height)
    ctx.globalAlpha = 1
  }
}

/**
 * Draws `draw()` enlarged by `scale` around `center` (in meters). Scaling
 * about the center changes only the size on screen. The point the engine
 * measures from stays exactly where it was.
 */
function scaledAbout(ctx: CanvasRenderingContext2D, center: Position, scale: number, draw: () => void): void {
  if (scale === 1) {
    draw()
    return
  }
  const cx = metersToPixelsX(center.x)
  const cy = metersToPixelsY(center.y)
  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(scale, scale)
  ctx.translate(-cx, -cy)
  draw()
  ctx.restore()
}

/**
 * The staged VAR reveal (U5) through the unchanged human drawVARLines.
 *
 * drawVARLines paints both lines and the gap in one call. To reveal them one
 * after another, it is drawn once through a clip region that grows over time:
 * a thin strip around the reference line wiping down the pitch, then one
 * around the attacker line, then the gap filling from the reference line
 * toward the attacker. The rectangles form one path, so their union is
 * clipped and no area is painted twice.
 */
function drawRevealedLines(ctx: CanvasRenderingContext2D, round: RoundSetup, review: SceneReview): void {
  const { reveal, analysis } = review
  if (reveal.reference <= 0) return
  const referenceX = metersToPixelsX(analysis.offsideLineX)
  const attackerX = metersToPixelsX(analysis.attackerX)
  const strip = 2 * LINE_REVEAL_HALF_WIDTH

  ctx.save()
  ctx.beginPath()
  ctx.rect(referenceX - LINE_REVEAL_HALF_WIDTH, 0, strip, CANVAS_HEIGHT * reveal.reference)
  if (reveal.attacker > 0) ctx.rect(attackerX - LINE_REVEAL_HALF_WIDTH, 0, strip, CANVAS_HEIGHT * reveal.attacker)
  if (reveal.separation > 0) {
    const gap = (attackerX - referenceX) * reveal.separation
    ctx.rect(Math.min(referenceX, referenceX + gap), 0, Math.abs(gap), CANVAS_HEIGHT)
  }
  ctx.clip()
  drawVARLines(ctx, round.scenario)
  ctx.restore()
}

/**
 * A dashed line from the ball to the receiver shows who the pass is for.
 * It stops short of the receiver ring so it never crosses the shirt number.
 */
function drawPassLine(ctx: CanvasRenderingContext2D, ball: Ball, receiver: Player, playerScale: number): void {
  const bx = metersToPixelsX(ball.position.x)
  const by = metersToPixelsY(ball.position.y)
  const rx = metersToPixelsX(receiver.position.x)
  const ry = metersToPixelsY(receiver.position.y)
  const ring = RECEIVER_RING_RADIUS * playerScale
  const length = Math.hypot(rx - bx, ry - by)
  if (length <= ring + 12) return

  const end = (length - ring - 4) / length
  ctx.save()
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)'
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  ctx.setLineDash([8, 7])
  ctx.beginPath()
  ctx.moveTo(bx, by)
  ctx.lineTo(bx + (rx - bx) * end, by + (ry - by) * end)
  ctx.stroke()
  ctx.restore()
}

/**
 * A white ring under the receiving attacker identifies the player being judged.
 * It marks only the attacker, never a defender, so it cannot point at the line.
 */
function drawReceiverMarker(ctx: CanvasRenderingContext2D, receiver: Player, playerScale: number): void {
  const x = metersToPixelsX(receiver.position.x)
  const y = metersToPixelsY(receiver.position.y)
  ctx.save()
  ctx.beginPath()
  ctx.arc(x, y, RECEIVER_RING_RADIUS * playerScale, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)'
  ctx.fill()
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 2.5
  ctx.stroke()
  ctx.restore()
}

// ---------------------------------------------------------------------------
// Magnified review (U5b)
// ---------------------------------------------------------------------------

/**
 * The magnified view: one or two horizontal strips that share one uniform
 * scale and one x-mapping (see layoutReview). The offside line is therefore
 * a single straight vertical line through every strip, and the gap is drawn
 * exactly to scale.
 *
 * The full pitch drawing is not reused here. Its 3 px markings would become
 * bars tens of pixels wide at this zoom and could be mistaken for the
 * measurement. Each strip shows plain mown grass in drawPitch's stripe colors instead.
 */
function drawMagnified(
  ctx: CanvasRenderingContext2D,
  round: RoundSetup,
  review: SceneReview,
  layout: ReviewLayout,
  width: number,
  height: number,
): void {
  const { analysis } = review
  const referenceX = (analysis.offsideLineX - layout.minX) * layout.pxPerMeter
  const attackerX = (analysis.attackerX - layout.minX) * layout.pxPerMeter

  // The navy shows through the gap between strips as a divider.
  ctx.fillStyle = '#0a1633'
  ctx.fillRect(0, 0, width, height)

  const markers = magnifiedMarkers(round, analysis)
  for (const band of layout.bands) {
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, band.top, width, band.height)
    ctx.clip()
    drawMagnifiedGrass(ctx, layout, band, width)
    for (const marker of markers) {
      const point = projectToBand(layout, band, marker.position)
      const margin = 24
      if (point.x < -margin || point.x > width + margin) continue
      if (point.y < band.top - margin || point.y > band.top + band.height + margin) continue
      drawReviewMarker(ctx, { ...marker, ...point })
    }
    drawChip(ctx, 10, band.top + 10, bandTitle(layout, band, round.scenario.attacker.position, analysis))
    ctx.restore()
  }

  drawMeasurementOverlay(ctx, {
    referenceX,
    attackerX,
    top: 0,
    bottom: height,
    offside: analysis.correctDecision === 'offside',
    distanceLabel: review.distanceLabel,
    bracketY: bracketPosition(layout, round.scenario.attacker.position, analysis, height),
  })
  drawScaleBar(ctx, width - 14, height - 14, layout.pxPerMeter)
  const narrow = width < 480
  drawChip(ctx, 10, height - (layout.resolvable ? 34 : 60), narrow ? 'Center to center' : 'Measured center to center (simplified model)')

  // Honesty over precision: if the gap is real but narrower than a few screen
  // pixels, say so rather than imply it can be judged by eye.
  if (!layout.resolvable) {
    drawChip(ctx, 10, height - 34, narrow ? `Too narrow to draw · ${review.distanceLabel}` : `Gap narrower than this screen can draw · measured ${review.distanceLabel}`)
  }
}

/**
 * Where to draw the dimension bracket and its label (they span about 40 px
 * downward from this y). With two strips, the divider between them is ideal:
 * each marker sits at its strip's center, far from the edge. Otherwise the
 * first candidate that clears both measured markers is used.
 */
function bracketPosition(layout: ReviewLayout, receiver: Position, analysis: RoundAnalysis, height: number): number {
  if (layout.bands.length === 2) return layout.bands[1].top - 20
  const [band] = layout.bands
  const markerYs = [receiver, analysis.referencePosition].map(p => projectToBand(layout, band, p).y)
  const clear = (y: number) => markerYs.every(m => m < y - 24 || m > y + 52)
  const candidates = [62, height / 2 - 20, height - 110]
  return candidates.find(clear) ?? 62
}

/** Stripes in drawPitch's colors with the same calmer saturation, in screen space. */
function drawMagnifiedGrass(ctx: CanvasRenderingContext2D, layout: ReviewLayout, band: ReviewBand, width: number): void {
  const first = Math.floor(layout.minX / STRIPE_WIDTH_M)
  const last = Math.floor(layout.maxX / STRIPE_WIDTH_M)
  for (let i = first; i <= last; i++) {
    const x0 = Math.max(0, (i * STRIPE_WIDTH_M - layout.minX) * layout.pxPerMeter)
    const x1 = Math.min(width, ((i + 1) * STRIPE_WIDTH_M - layout.minX) * layout.pxPerMeter)
    ctx.fillStyle = STRIPE_COLORS[((i % 2) + 2) % 2]
    ctx.fillRect(x0, band.top, x1 - x0, band.height)
  }
  ctx.save()
  ctx.globalCompositeOperation = 'saturation'
  ctx.fillStyle = TURF_SATURATION
  ctx.fillRect(0, band.top, width, band.height)
  ctx.restore()
}

interface MagnifiedMarker {
  position: Position
  kind: ReviewMarkerKind
  label?: string
  measured: boolean
}

/**
 * Every rendered player and the ball, in magnified marker form. Only the two
 * measured points get crosshairs: the receiver, and whatever set the line
 * (the second-last defender or the ball). The halfway line has no marker.
 */
function magnifiedMarkers(round: RoundSetup, analysis: RoundAnalysis): MagnifiedMarker[] {
  const { scenario, passer, supportingAttackers } = round
  const markers: MagnifiedMarker[] = scenario.defenders.map(defender => ({
    position: defender.position,
    kind: defender.isGoalkeeper ? 'goalkeeper' : 'defender',
    label: `#${defender.id}`,
    measured: analysis.reference === 'second-last-defender' && defender.id === analysis.secondLastDefenderId,
  }))
  for (const attacker of [passer, ...supportingAttackers]) {
    markers.push({ position: attacker.position, kind: 'attacker', label: `#${attacker.id}`, measured: false })
  }
  markers.push({ position: scenario.ball.position, kind: 'ball', measured: analysis.reference === 'ball' })
  markers.push({ position: scenario.attacker.position, kind: 'attacker', label: `#${scenario.attacker.id}`, measured: true })
  return markers
}

/** "Receiver + Defender #4", naming what each strip is centered on. */
function bandTitle(layout: ReviewLayout, band: ReviewBand, receiver: Position, analysis: RoundAnalysis): string {
  const inBand = (p: Position) => p.y >= band.rect.minY && p.y <= band.rect.maxY
  const names: string[] = []
  if (inBand(receiver)) names.push('Receiver')
  if (analysis.reference === 'second-last-defender' && inBand(analysis.referencePosition)) {
    names.push(`Defender #${analysis.secondLastDefenderId}`)
  }
  if (analysis.reference === 'ball' && inBand(analysis.referencePosition)) names.push('Ball')
  if (analysis.reference === 'halfway-line' && layout.bands.indexOf(band) === 0) names.push('Halfway line')
  return names.join(' + ') || 'Detail'
}

// ---------------------------------------------------------------------------
// Precision strip (C7-01)
// ---------------------------------------------------------------------------

const STRIP_FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif'
/** Same palette as drawPlayer's PLAYER_COLORS. No VAR line color appears here. */
const STRIP_COLORS = { receiver: '#2563EB', defender: '#DC2626', goalkeeper: '#FACC15', ball: '#FFFFFF', halfway: '#FFFFFF' } as const

/**
 * Draws the precision strip from its layout: three lanes that share one
 * horizontal scale. Each marker has a center tick that spans its whole lane.
 * The lanes touch, so the receiver's tick meets every defender's and the
 * ball's tick edge to edge, and a 1 cm offset shows as a visible step.
 */
function drawPrecisionStrip(ctx: CanvasRenderingContext2D, layout: PrecisionLayout, width: number, waiting: boolean): void {
  const { top, height, lanes, plotLeft, plotRight } = layout
  const narrow = width < 640
  ctx.save()
  ctx.fillStyle = 'rgba(10, 22, 51, 0.95)'
  ctx.fillRect(0, top, width, height)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)'
  ctx.fillRect(0, top, width, 1)

  ctx.font = `800 10px ${STRIP_FONT}`
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.fillStyle = '#A9B4CF'
  ctx.fillText('PRECISION VIEW', 10, top + 11)
  ctx.textAlign = 'right'
  ctx.fillText(`GRID 10 CM`, width - 10, top + 11)

  if (waiting) {
    ctx.textAlign = 'center'
    ctx.font = `600 12px ${STRIP_FONT}`
    ctx.fillText('Opens when the play freezes', width / 2, top + height / 2 + 6)
    ctx.restore()
    return
  }

  // Lane backgrounds: the receiver's lane is a touch lighter, as the subject.
  const laneFill = { defenders: 0.04, receiver: 0.09, reference: 0.04 } as const
  for (const lane of ['defenders', 'receiver', 'reference'] as const) {
    ctx.fillStyle = `rgba(255, 255, 255, ${laneFill[lane]})`
    ctx.fillRect(plotLeft, lanes[lane].top, plotRight - plotLeft, lanes[lane].height)
  }

  // Neutral grid at absolute 10 cm positions.
  const gridTop = lanes.defenders.top
  const gridBottom = lanes.reference.top + lanes.reference.height
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.13)'
  ctx.lineWidth = 1
  for (const x of layout.gridX) {
    ctx.beginPath()
    ctx.moveTo(x, gridTop)
    ctx.lineTo(x, gridBottom)
    ctx.stroke()
  }

  // Lane names in the gutter.
  ctx.font = `700 10px ${STRIP_FONT}`
  ctx.textAlign = 'left'
  ctx.fillStyle = '#A9B4CF'
  const names = narrow ? { defenders: 'DEF', receiver: 'REC', reference: 'BALL' } : { defenders: 'DEFENSE', receiver: 'RECEIVER', reference: 'BALL' }
  for (const lane of ['defenders', 'receiver', 'reference'] as const) {
    ctx.fillText(names[lane], 8, lanes[lane].top + lanes[lane].height / 2)
  }

  const onScreen = layout.items.filter(item => item.screenX !== null)
  for (const item of onScreen) drawStripItem(ctx, layout, item)

  // Neutral edge indicators: which items lie beyond the window, by name only.
  for (const lane of ['defenders', 'receiver', 'reference'] as const) {
    for (const side of ['left', 'right'] as const) {
      const labels = layout.items.filter(i => i.lane === lane && i.side === side).map(i => i.label)
      if (labels.length === 0) continue
      const text = side === 'left' ? `◂ ${labels.join(' ')}` : `${labels.join(' ')} ▸`
      ctx.font = `700 10px ${STRIP_FONT}`
      const w = ctx.measureText(text).width + 10
      const x = side === 'left' ? plotLeft + 2 : plotRight - w - 2
      const y = lanes[lane].top + (lane === 'defenders' ? 6 : 4)
      ctx.fillStyle = 'rgba(169, 180, 207, 0.22)'
      ctx.fillRect(x, y, w, 16)
      ctx.fillStyle = '#D6DCEA'
      ctx.textAlign = 'left'
      ctx.fillText(text, x + 5, y + 8.5)
    }
  }
  ctx.restore()
}

function drawStripItem(ctx: CanvasRenderingContext2D, layout: PrecisionLayout, item: PrecisionItem): void {
  const x = item.screenX
  if (x === null) return
  const lane = layout.lanes[item.lane]
  const rowHeight = item.lane === 'defenders' ? lane.height / 2 : lane.height
  const cy = lane.top + rowHeight * item.row + rowHeight / 2

  if (item.kind !== 'halfway') {
    ctx.beginPath()
    ctx.arc(x, cy, item.kind === 'ball' ? 5.5 : 7, 0, Math.PI * 2)
    ctx.fillStyle = STRIP_COLORS[item.kind]
    ctx.fill()
    ctx.lineWidth = 1.5
    ctx.strokeStyle = item.kind === 'ball' ? '#111827' : '#FFFFFF'
    ctx.stroke()
  }

  // The center tick spans the whole lane, so it meets the ticks in the
  // neighboring lanes edge to edge. A dark halo keeps it visible on any fill.
  for (const [color, w] of [['rgba(10, 22, 51, 0.85)', 3.5], [item.kind === 'halfway' ? '#FFFFFF' : '#F8FAFC', 1.5]] as const) {
    ctx.strokeStyle = color
    ctx.lineWidth = w
    ctx.beginPath()
    ctx.moveTo(x, lane.top)
    ctx.lineTo(x, lane.top + lane.height)
    ctx.stroke()
  }

  ctx.font = `700 10px ${STRIP_FONT}`
  ctx.textAlign = 'left'
  ctx.fillStyle = '#FFFFFF'
  ctx.fillText(item.label, x + (item.kind === 'halfway' ? 5 : 10), cy + (item.kind === 'halfway' ? 0 : 0.5))
}

// ---------------------------------------------------------------------------
// Turf finish
// ---------------------------------------------------------------------------

/**
 * drawPitch paints flat stripes in fairly saturated greens. Two light passes
 * make it read as real turf without touching the human file:
 *
 * 1. "saturation" blending keeps each pixel's hue and brightness and takes a
 *    calmer saturation from the fill. Pure white has no saturation, so the
 *    field markings stay crisp white.
 * 2. A tiled grain pattern adds the fine, irregular texture of grass.
 */
function drawTurfFinish(ctx: CanvasRenderingContext2D): void {
  ctx.save()
  ctx.globalCompositeOperation = 'saturation'
  ctx.fillStyle = TURF_SATURATION
  ctx.fillRect(-TURF_OVERSCAN, -TURF_OVERSCAN, CANVAS_WIDTH + 2 * TURF_OVERSCAN, CANVAS_HEIGHT + 2 * TURF_OVERSCAN)

  const grain = getGrainPattern(ctx)
  if (grain) {
    ctx.globalCompositeOperation = 'soft-light'
    ctx.globalAlpha = 0.5
    ctx.fillStyle = grain
    ctx.fillRect(-TURF_OVERSCAN, -TURF_OVERSCAN, CANVAS_WIDTH + 2 * TURF_OVERSCAN, CANVAS_HEIGHT + 2 * TURF_OVERSCAN)
  }
  ctx.restore()
}

let grainTile: HTMLCanvasElement | null = null

/**
 * Builds a small grayscale noise tile once and reuses it. A fixed hash
 * replaces Math.random, so the turf looks identical on every render and in
 * every screenshot.
 */
function getGrainPattern(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  if (!grainTile) {
    if (typeof document === 'undefined') return null
    const size = 96
    const tile = document.createElement('canvas')
    tile.width = size
    tile.height = size
    const tileCtx = tile.getContext('2d')
    if (!tileCtx) return null

    const image = tileCtx.createImageData(size, size)
    for (let i = 0; i < size * size; i++) {
      // Integer hash (a variant of the "xorshift-multiply" mix) → 0..255.
      let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b)
      h ^= h >>> 13
      h = Math.imul(h, 0xc2b2ae35)
      h ^= h >>> 16
      // Squeeze the noise toward mid-gray. In soft-light, 128 is neutral.
      const value = 128 + (((h & 0xff) - 128) >> 1)
      image.data.set([value, value, value, 255], i * 4)
    }
    tileCtx.putImageData(image, 0, 0)
    grainTile = tile
  }
  return ctx.createPattern(grainTile, 'repeat')
}
