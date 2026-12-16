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
import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  metersToPixelsX,
  metersToPixelsY
} from '../utils/coordinates'

/**
 * Draws the penalty area, goal area, penalty spot
 * and penalty arc on either side of the field.
 */
function drawPenaltyArea(
  ctx: CanvasRenderingContext2D,
  side: 'left' | 'right'
) {

  // Determine which side of the field we are drawing.
  const isLeft = side === 'left'

  // Calculate the vertical center of the field.
  const centerY = CANVAS_HEIGHT / 2

  // Convert penalty area dimensions into pixels.
  const penaltyWidth = metersToPixelsX(16.5)
  const penaltyHeight = metersToPixelsY(40.32)

  // Convert goal area dimensions into pixels.
  const goalAreaWidth = metersToPixelsX(5.5)
  const goalAreaHeight = metersToPixelsY(18.32)

  // Calculate where each rectangle begins.
  const penaltyX = isLeft
    ? 0
    : CANVAS_WIDTH - penaltyWidth

  const goalAreaX = isLeft
    ? 0
    : CANVAS_WIDTH - goalAreaWidth

  // Draw the large penalty area.
  ctx.strokeRect(
    penaltyX,
    centerY - penaltyHeight / 2,
    penaltyWidth,
    penaltyHeight
  )

  // Draw the smaller goal area.
  ctx.strokeRect(
    goalAreaX,
    centerY - goalAreaHeight / 2,
    goalAreaWidth,
    goalAreaHeight
  )

  // Position the penalty spot 11 meters from the goal line.
  const penaltySpotX = isLeft
    ? metersToPixelsX(11)
    : CANVAS_WIDTH - metersToPixelsX(11)

  // Draw the penalty spot.
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(penaltySpotX, centerY, 4, 0, Math.PI * 2)
  ctx.fill()

  // Calculate the radius of the penalty arc.
  const radius = metersToPixelsX(9.15)

  // Calculate the angle where the arc intersects
  // the outside edge of the penalty area.
  const angle = Math.acos(5.5 / 9.15)

  // Draw only the portion outside the penalty area.
  ctx.beginPath()
  ctx.arc(
    penaltySpotX,
    centerY,
    radius,
    isLeft ? -angle : Math.PI - angle,
    isLeft ? angle : Math.PI + angle
  )
  ctx.stroke()
}


/**
 * Draws the four corner arcs of the soccer field.
 * Each corner has a radius of one meter.
 */
function drawCornerArcs(ctx: CanvasRenderingContext2D) {

  // Convert the corner radius from meters to pixels.
  const radius = metersToPixelsX(1)

  // Define the coordinates and angles of each corner.
  const corners = [
    // Top-left corner.
    { x: 0, y: 0, start: 0, end: Math.PI / 2 },

    // Top-right corner.
    { x: CANVAS_WIDTH, y: 0, start: Math.PI / 2, end: Math.PI },

    // Bottom-left corner.
    { x: 0, y: CANVAS_HEIGHT, start: Math.PI * 1.5, end: Math.PI * 2 },

    // Bottom-right corner.
    { x: CANVAS_WIDTH, y: CANVAS_HEIGHT, start: Math.PI, end: Math.PI * 1.5 }
  ]

  // Iterate through each corner and draw its quarter circle.
  corners.forEach((corner) => {
    ctx.beginPath()
    ctx.arc(
      corner.x,
      corner.y,
      radius,
      corner.start,
      corner.end
    )
    ctx.stroke()
  })
}


/**
 * Draws both goal mouths using thicker white lines
 * and circular goalposts.
 */
function drawGoals(ctx: CanvasRenderingContext2D) {

  // Convert the goal width into pixels.
  const goalWidth = metersToPixelsY(7.32)

  // Calculate the vertical center of the field.
  const centerY = CANVAS_HEIGHT / 2

  // Calculate the positions of both goalposts.
  const topPost = centerY - goalWidth / 2
  const bottomPost = centerY + goalWidth / 2

  // Keep both goals visible inside the canvas.
  const goalPositions = [4, CANVAS_WIDTH - 4]

  // Preserve the existing canvas drawing settings.
  ctx.save()

  // Configure the appearance of the goals.
  ctx.strokeStyle = '#ffffff'
  ctx.fillStyle = '#ffffff'
  ctx.lineWidth = 6

  // Draw the left and right goals.
  goalPositions.forEach((x) => {

    // Draw the goal mouth.
    ctx.beginPath()
    ctx.moveTo(x, topPost)
    ctx.lineTo(x, bottomPost)
    ctx.stroke()

    // Draw the upper goalpost.
    ctx.beginPath()
    ctx.arc(x, topPost, 4, 0, Math.PI * 2)
    ctx.fill()

    // Draw the lower goalpost.
    ctx.beginPath()
    ctx.arc(x, bottomPost, 4, 0, Math.PI * 2)
    ctx.fill()
  })

  // Restore the previous drawing settings.
  ctx.restore()
}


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

    // Define the number of vertical grass stripes.
    const stripeCount = 10

    // Calculate the width of each grass stripe.
    const stripeWidth = CANVAS_WIDTH / stripeCount

    // Draw alternating shades of green to simulate grass.
    for (let i = 0; i < stripeCount; i++) {

      // Alternate colors between even and odd stripes.
      ctx.fillStyle = i % 2 === 0 ? '#238636' : '#2a9442'

      // Draw each stripe from left to right.
      ctx.fillRect(
        i * stripeWidth,
        0,
        stripeWidth,
        CANVAS_HEIGHT
      )
    }

    // Configure the appearance of field markings.
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 3

    // Draw the outer boundary of the soccer field.
    ctx.strokeRect(
      1.5,
      1.5,
      CANVAS_WIDTH - 3,
      CANVAS_HEIGHT - 3
    )

    // Calculate the center of the soccer field.
    const centerX = metersToPixelsX(52.5)
    const centerY = metersToPixelsY(34)

    // Draw the halfway line.
    ctx.beginPath()
    ctx.moveTo(centerX, 0)
    ctx.lineTo(centerX, CANVAS_HEIGHT)
    ctx.stroke()

    // Draw the center circle with a radius of 9.15 meters.
    ctx.beginPath()
    ctx.arc(
      centerX,
      centerY,
      metersToPixelsX(9.15),
      0,
      Math.PI * 2
    )
    ctx.stroke()

    // Draw the center spot.
    ctx.fillStyle = '#ffffff'
    ctx.beginPath()
    ctx.arc(centerX, centerY, 4, 0, Math.PI * 2)
    ctx.fill()

    // Draw the penalty areas on both ends of the field.
    drawPenaltyArea(ctx, 'left')
    drawPenaltyArea(ctx, 'right')
    // Draw the four corner markings.
    drawCornerArcs(ctx)
    // Draw both goals.
    drawGoals(ctx)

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

