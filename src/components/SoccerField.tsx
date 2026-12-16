/**
 * Renders the soccer field using the HTML Canvas API.
 * Provides the graphical foundation for players,
 * ball movement and VAR reference lines.
 */

import { useEffect, useRef } from 'react'
// Import the reusable player rendering function.
import { drawPlayer } from '../rendering/drawPlayer'
import { drawBall } from '../rendering/drawBall'
import { sampleScenario } from '../engine/sampleScenario'
// Import the VAR visualization renderer.
import { drawVARLines } from '../rendering/drawVARLines'
// Import the pitch renderer.
import { drawPitch } from '../rendering/drawPitch'
import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT
} from '../utils/coordinates'

function SoccerField() {

  // Create a reference to the HTML canvas element.
  const canvasRef = useRef<HTMLCanvasElement>(null)

  // Draw the field after React mounts the component.
  useEffect(() => {

    // Access the actual canvas element.
    const canvas = canvasRef.current

    // Stop execution if the canvas is unavailable.
    if (!canvas) return

    // Obtain the two-dimensional drawing context.
    const ctx = canvas.getContext('2d')

    // Stop if the browser cannot provide a drawing context.
    if (!ctx) return

    // Draw the grass, markings and goals.
    drawPitch(ctx)

    // Draw the VAR analysis underneath the players.
    drawVARLines(ctx, sampleScenario)

    // Draw the attacking player.
    drawPlayer(ctx, sampleScenario.attacker)

    // Draw all opposing players.
    sampleScenario.defenders.forEach((defender) => {
      drawPlayer(ctx, defender)
    })

    // Draw the soccer ball.
    drawBall(ctx, sampleScenario.ball)
  }, [])

  // Render a responsive canvas while preserving its aspect ratio.
  return (
    <canvas
      ref={canvasRef}
      width={CANVAS_WIDTH}
      height={CANVAS_HEIGHT}
      aria-label="Soccer field"
      style={{
        width: '100%',
        maxWidth: '1050px',
        height: 'auto',
        display: 'block',
        margin: '0 auto'
      }}
    />
  )
}

export default SoccerField

