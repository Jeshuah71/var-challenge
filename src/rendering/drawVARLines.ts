/**
 * Renders VAR reference lines and the distance
 * between the attacker and the offside line.
 */

import type { Scenario } from '../types/game'

import {
  getOffsideLine,
  evaluateOffside
} from '../engine/offside'

import {
  CANVAS_HEIGHT,
  metersToPixelsX
} from '../utils/coordinates'

// Reference line representing the offside boundary.
const REFERENCE_COLOR = '#FB923C'

// Reference line representing the attacking player.
const ATTACKER_COLOR = '#38BDF8'

// Width of each VAR line in canvas pixels.
const LINE_WIDTH = 3


/**
 * Draws the VAR analysis for a given attacking scenario.
 *
 * @param ctx - Canvas drawing context.
 * @param scenario - Current attacking scenario.
 */
export function drawVARLines(
  ctx: CanvasRenderingContext2D,
  scenario: Scenario
): void {

  // Calculate the official reference line for our simulation.
  const offsideLine = getOffsideLine(
    scenario.defenders,
    scenario.ball
  )

  // Obtain the attacker's horizontal position.
  const attackerX = scenario.attacker.position.x

  // Determine whether the attacker is offside or onside.
  const decision = evaluateOffside(scenario)

  // Convert both positions from meters into pixels.
  const referencePixel = metersToPixelsX(offsideLine)
  const attackerPixel = metersToPixelsX(attackerX)

  // Calculate the absolute distance between both lines.
  const distancePixels = Math.abs(attackerPixel - referencePixel)

  // Determine where the highlighted region begins.
  const startX = Math.min(referencePixel, attackerPixel)

  // Preserve the existing canvas drawing settings.
  ctx.save()

  // Highlight the space between the two reference lines.
  // Red represents offside and green represents onside.
  ctx.fillStyle = decision === 'offside'
    ? 'rgba(239, 68, 68, 0.35)'
    : 'rgba(74, 222, 128, 0.35)'

  ctx.fillRect(
    startX,
    0,
    distancePixels,
    CANVAS_HEIGHT
  )

  // Configure the width of both VAR lines.
  ctx.lineWidth = LINE_WIDTH

  // Draw the orange offside reference line.
  ctx.strokeStyle = REFERENCE_COLOR
  ctx.beginPath()
  ctx.moveTo(referencePixel, 0)
  ctx.lineTo(referencePixel, CANVAS_HEIGHT)
  ctx.stroke()

  // Draw the blue attacker reference line.
  ctx.strokeStyle = ATTACKER_COLOR
  ctx.beginPath()
  ctx.moveTo(attackerPixel, 0)
  ctx.lineTo(attackerPixel, CANVAS_HEIGHT)
  ctx.stroke()

  // Restore the previous canvas configuration.
  ctx.restore()
}
