import { useEffect, useMemo, useRef } from 'react'
import type { GamePhase, RoundResult, RoundSetup } from '../../game/contracts'
import { drawScene, type SceneReview } from '../../rendering/scene'
import { fitView, frameIdle, framePlay, layoutReview, orientationFor } from '../canvas/framing'
import { ballScale, minimumSeparationWorld, playerMarkerScale } from '../canvas/markers'
import { layoutPrecision, precisionBandHeight, precisionInput, usesPrecision } from '../canvas/precision'
import {
  MAGNIFY_FADE_MS,
  REVEAL,
  approachDuration,
  approachPose,
  easeOutCubic,
  revealStages,
} from '../canvas/timeline'
import { useDevicePixelRatio } from '../hooks/useDevicePixelRatio'
import { useElementSize } from '../hooks/useElementSize'
import { describeDistance } from '../selectors'

interface GameCanvasProps {
  phase: GamePhase
  round: RoundSetup | null
  roundKey: number
  /** The result under review, or null outside 'review'. */
  result: RoundResult | null
  magnified: boolean
  /** performance.now() of the last magnify toggle, for the crossfade. */
  magnifyChangedAt: number
  reducedMotion: boolean
  /** Called once per round, from the frame that draws the exact pass position. */
  onApproachComplete: (roundKey: number, at: number) => void
  /** Text alternative for the canvas, since its pixels are invisible to assistive tech. */
  label: string
}

/**
 * The pitch. Layout (size and aspect ratio) is decided by CSS. This component
 * measures the result and draws into it:
 *
 * 1. The backing store is sized to CSS px × devicePixelRatio, so one canvas
 *    pixel equals one device pixel and lines stay sharp on Retina screens.
 * 2. The box's shape picks the orientation, and framing.ts picks the camera.
 * 3. One requestAnimationFrame loop draws the approach, the VAR reveal and
 *    the magnify crossfade, and stops as soon as nothing is moving.
 */
export function GameCanvas(props: GameCanvasProps) {
  const { phase, round, roundKey, result, magnified, magnifyChangedAt, reducedMotion, onApproachComplete, label } = props
  const boxRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { width, height } = useElementSize(boxRef)
  const dpr = useDevicePixelRatio()

  // Hard and expert rounds reserve a band at the bottom for the precision
  // strip. The pitch is fitted into the space above it, so the strip never
  // covers a player. Whether a round has the strip depends on its tier only.
  const precisionOn = round !== null && usesPrecision(round) && (phase === 'approach' || phase === 'decision' || phase === 'review')
  const band = precisionOn && width > 0 ? precisionBandHeight(width) : 0

  const orientation = orientationFor(width, height)
  const view = useMemo(() => {
    const frame = round ? framePlay(round, orientation) : frameIdle(orientation)
    return fitView(frame, width, height - band)
  }, [round, orientation, width, height, band])

  const precision = useMemo(
    () => (precisionOn && round && width > 0 ? layoutPrecision(precisionInput(round), width, height) : null),
    [precisionOn, round, width, height],
  )

  const sizes = useMemo(() => {
    if (!round) return { player: 1, ball: 1 }
    const player = playerMarkerScale(view.scale, minimumSeparationWorld(round))
    return { player, ball: ballScale(round, player) }
  }, [round, view.scale])

  const layout = useMemo(() => {
    if (!round || !result || width === 0) return null
    return layoutReview(result.analysis, round.scenario.attacker.position, width, height)
  }, [round, result, width, height])

  /**
   * When the current phase of the current round began. It lives in a ref and
   * not in state, so a resize during the approach redraws in place instead of
   * restarting the run.
   */
  const clock = useRef({ key: '', startedAt: 0, approachReported: false })

  useEffect(() => {
    const key = `${roundKey}:${phase}`
    if (clock.current.key !== key) clock.current = { key, startedAt: performance.now(), approachReported: false }
    const { startedAt } = clock.current

    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d') ?? null
    if (canvas && ctx && width > 0 && height > 0) {
      // Resizing the backing store also clears it, so only touch it on change.
      const deviceWidth = Math.round(width * dpr)
      const deviceHeight = Math.round(height * dpr)
      if (canvas.width !== deviceWidth) canvas.width = deviceWidth
      if (canvas.height !== deviceHeight) canvas.height = deviceHeight
    }

    const approachMs = round ? approachDuration(round, reducedMotion) : 0

    const render = (now: number): boolean => {
      const elapsed = now - startedAt
      let pose = undefined
      let moving = false

      if (phase === 'approach' && round) {
        const progress = approachMs === 0 ? 1 : elapsed / approachMs
        pose = approachPose(round, progress)
        moving = progress < 1
      }

      let review: SceneReview | undefined
      if (phase === 'review' && result) {
        const fade = reducedMotion ? 1 : easeOutCubic((now - magnifyChangedAt) / MAGNIFY_FADE_MS)
        review = {
          analysis: result.analysis,
          reveal: revealStages(elapsed, reducedMotion),
          magnify: magnified ? fade : 1 - fade,
          layout,
          distanceLabel: describeDistance(result.analysis.marginCm),
        }
        moving = (!reducedMotion && elapsed < REVEAL.total) || (!reducedMotion && now - magnifyChangedAt < MAGNIFY_FADE_MS)
      }

      if (ctx && width > 0 && height > 0) {
        drawScene(ctx, {
          width, height, dpr, view, phase, round, pose, review, precision,
          playerScale: sizes.player, ballScale: sizes.ball,
        })
      }

      // The freeze frame has just been drawn with the exact scenario objects.
      // Only now does the round move to 'decision'. The roundKey was captured
      // when this loop started, so a stale loop can never complete a newer round.
      if (phase === 'approach' && !moving && !clock.current.approachReported) {
        clock.current.approachReported = true
        onApproachComplete(roundKey, now)
      }
      return moving
    }

    let frame = 0
    const loop = (now: number) => {
      if (render(now)) frame = requestAnimationFrame(loop)
    }
    // Draw immediately, so a resize or a new phase never shows a blank frame,
    // then keep animating only while something is in motion.
    if (render(performance.now())) frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [phase, round, roundKey, result, width, height, dpr, view, sizes, layout, precision, magnified, magnifyChangedAt, reducedMotion, onApproachComplete])

  return (
    <div ref={boxRef} className="pitch-box" data-orientation={orientation}>
      <canvas ref={canvasRef} className="pitch-canvas" role="img" aria-label={label} />
    </div>
  )
}
