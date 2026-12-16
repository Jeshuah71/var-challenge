/**
 * Responsible for rendering individual soccer players
 * on the canvas using their real-world coordinates.
 */

import type { Player } from '../types/game'

import {
  metersToPixelsX,
  metersToPixelsY
} from '../utils/coordinates'


// Player marker radius in canvas pixels
const PLAYER_RADIUS = 16

// Define uniform colors for each player category.
const PLAYER_COLORS = {
  attacker: '#2563EB',
  defender: '#DC2626',
  goalkeeper: '#FACC15'
}

/**
 * Draws a soccer player with a colored uniform,
 * white outline, shadow and identification number.
 *
 * @param ctx - Canvas drawing context.
 * @param player - Player information and position.
 */
export function drawPlayer(
  ctx: CanvasRenderingContext2D,
  player: Player
): void {

  // Convert the player's position from meters to pixels.
  const x = metersToPixelsX(player.position.x)
  const y = metersToPixelsY(player.position.y)

  // Select the player's color based on their role.
  const color = player.isGoalkeeper
    ? PLAYER_COLORS.goalkeeper
    : PLAYER_COLORS[player.team]

  // Preserve the existing canvas configuration.
  ctx.save()

  // Add a subtle shadow beneath the player.
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)'
  ctx.shadowBlur = 6
  ctx.shadowOffsetY = 3

  // Draw the player's circular body.
  ctx.beginPath()
  ctx.arc(x, y, PLAYER_RADIUS, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()

  // Disable the shadow before drawing details.
  ctx.shadowColor = 'transparent'

  // Draw a white outline around the player.
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 2.5
  ctx.stroke()

  // Use dark text for the yellow goalkeeper.
  ctx.fillStyle = player.isGoalkeeper
    ? '#111827'
    : '#FFFFFF'

  // Configure the player number's typography.
  ctx.font = 'bold 14px Arial'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  // Display the player's ID at the center.
  ctx.fillText(String(player.id), x, y)

  // Restore the previous canvas configuration.
  ctx.restore()
}
