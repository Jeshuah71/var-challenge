/**
 * Composes one frame of the game canvas.
 *
 * Draw order (back to front):
 *   run-off grass → pitch (human drawPitch) → turf finish → VAR lines (review only)
 *   → pass line + receiver marker → players (human drawPlayer) → ball (human drawBall)
 *
 * The human primitives draw in a fixed 1050 × 680 "world" space and are called
 * unchanged. This file only sets the transform around them: it maps world px to
 * the canvas through the camera view, then multiplies by devicePixelRatio so
 * every line is drawn at device resolution and stays sharp on high-DPI screens.
 */

import type { GamePhase, RoundSetup } from '../game/contracts'
import type { Ball, Player } from '../types/game'
import type { ViewTransform } from '../ui/canvas/framing'
import { CANVAS_HEIGHT, CANVAS_WIDTH, metersToPixelsX, metersToPixelsY } from '../utils/coordinates'
import { drawBall } from './drawBall'
import { drawPitch } from './drawPitch'
import { drawPlayer } from './drawPlayer'
import { drawVARLines } from './drawVARLines'

/** Where everyone stands in the frame being drawn. U3 will pass interpolated poses. */
export interface ScenePose {
  players: readonly Player[]
  ball: Ball
  receiverId: number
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
}

/** Grass outside the touchlines: one step darker than the pitch stripes. */
const RUN_OFF_COLOR = '#1b6a2c'

/** World px of run-off covered by the turf finish on every side. Larger than any camera bleed. */
const TURF_OVERSCAN = 200

/** World px. The receiver ring sits just outside drawPlayer's 16 px marker. */
const RECEIVER_RING_RADIUS = 25

/**
 * Everyone in the round at the moment of the pass. Defenders go first and
 * attackers last, so if two markers ever touch, the attacker the player is
 * judging is the one fully visible.
 */
export function poseAtPass(round: RoundSetup): ScenePose {
  const { scenario, passer, supportingAttackers } = round
  return {
    players: [...scenario.defenders, ...supportingAttackers, passer, scenario.attacker],
    ball: scenario.ball,
    receiverId: scenario.attacker.id,
  }
}

export function drawScene(ctx: CanvasRenderingContext2D, input: SceneInput): void {
  const { width, height, dpr, view, phase, round } = input

  // 1. Run-off grass fills the whole canvas, including any letterbox space.
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.fillStyle = RUN_OFF_COLOR
  ctx.fillRect(0, 0, width, height)

  // 2. From here on, draw in world px. One transform does both jobs:
  //    camera (scale + translate) and device pixel ratio.
  ctx.setTransform(dpr * view.scale, 0, 0, dpr * view.scale, dpr * view.tx, dpr * view.ty)
  drawPitch(ctx)
  drawTurfFinish(ctx)

  // Players are hidden on the start and results screens. The pitch alone is the backdrop.
  if (!round || phase === 'ready' || phase === 'complete') return

  // 3. The VAR lines appear only once the call is made. Before 'review' nothing
  //    on the canvas may hint at the line or the verdict (CONTRACTS, rule 13).
  if (phase === 'review') drawVARLines(ctx, round.scenario)

  const pose = input.pose ?? poseAtPass(round)
  const receiver = pose.players.find(player => player.id === pose.receiverId)
  if (receiver) {
    drawPassLine(ctx, pose.ball, receiver)
    drawReceiverMarker(ctx, receiver)
  }
  pose.players.forEach(player => drawPlayer(ctx, player))
  drawBall(ctx, pose.ball)
}

/**
 * A dashed line from the ball to the receiver shows who the pass is for.
 * It stops short of the receiver ring so it never crosses the shirt number.
 */
function drawPassLine(ctx: CanvasRenderingContext2D, ball: Ball, receiver: Player): void {
  const bx = metersToPixelsX(ball.position.x)
  const by = metersToPixelsY(ball.position.y)
  const rx = metersToPixelsX(receiver.position.x)
  const ry = metersToPixelsY(receiver.position.y)
  const length = Math.hypot(rx - bx, ry - by)
  if (length <= RECEIVER_RING_RADIUS + 12) return

  const end = (length - RECEIVER_RING_RADIUS - 4) / length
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
function drawReceiverMarker(ctx: CanvasRenderingContext2D, receiver: Player): void {
  const x = metersToPixelsX(receiver.position.x)
  const y = metersToPixelsY(receiver.position.y)
  ctx.save()
  ctx.beginPath()
  ctx.arc(x, y, RECEIVER_RING_RADIUS, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)'
  ctx.fill()
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 2.5
  ctx.stroke()
  ctx.restore()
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
  ctx.fillStyle = 'hsl(135 36% 50%)'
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
