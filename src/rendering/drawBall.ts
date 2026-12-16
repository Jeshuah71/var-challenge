/**
 * Renders the soccer ball on the field using
 * its real-world position.
 */

import type { Ball } from '../types/game'

import {
  metersToPixelsX,
  metersToPixelsY
} from '../utils/coordinates'

// Use an enlarged radius to improve visibility.
const BALL_RADIUS = 8

/**
 * Draws a soccer ball with a white body,
 * dark outline and subtle shadow.
 */
export function drawBall(
  ctx: CanvasRenderingContext2D,
  ball: Ball
): void {

  // Convert the ball's coordinates into pixels.
  const x = metersToPixelsX(ball.position.x)
  const y = metersToPixelsY(ball.position.y)

  // Preserve the current drawing settings.
  ctx.save()

  // Create a shadow underneath the ball.
  ctx.shadowColor = 'rgba(0, 0, 0, 0.4)'
  ctx.shadowBlur = 4
  ctx.shadowOffsetY = 2

  // Draw the white body of the ball.
  ctx.beginPath()
  ctx.arc(x, y, BALL_RADIUS, 0, Math.PI * 2)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()

  // Remove the shadow before drawing details.
  ctx.shadowColor = 'transparent'

  // Draw the external border.
  ctx.strokeStyle = '#111827'
  ctx.lineWidth = 1.5
  ctx.stroke()

  // Draw the central dark patch.
  ctx.beginPath()
  ctx.arc(x, y, 3, 0, Math.PI * 2)
  ctx.fillStyle = '#111827'
  ctx.fill()

  // Restore the original drawing settings.
  ctx.restore()
}
