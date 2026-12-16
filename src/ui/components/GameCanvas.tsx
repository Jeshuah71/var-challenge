import { useLayoutEffect, useMemo, useRef } from 'react'
import type { GamePhase, RoundSetup } from '../../game/contracts'
import { drawScene } from '../../rendering/scene'
import { fitView, frameIdle, framePlay, orientationFor } from '../canvas/framing'
import { useDevicePixelRatio } from '../hooks/useDevicePixelRatio'
import { useElementSize } from '../hooks/useElementSize'

interface GameCanvasProps {
  phase: GamePhase
  round: RoundSetup | null
  /** Text alternative for the canvas, since its pixels are invisible to assistive tech. */
  label: string
}

/**
 * The pitch. Layout (size and aspect ratio) is decided by CSS. This component
 * measures the result and draws into it:
 *
 * 1. The backing store is sized to CSS px × devicePixelRatio, so one canvas
 *    pixel equals one device pixel and lines stay sharp on Retina screens.
 * 2. The box's shape picks the orientation: the full pitch when wide, the
 *    attacking half when tall (phones), using the pure framing module.
 * 3. drawScene() composes the frame with the human draw primitives.
 */
export function GameCanvas({ phase, round, label }: GameCanvasProps) {
  const boxRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const { width, height } = useElementSize(boxRef)
  const dpr = useDevicePixelRatio()

  const orientation = orientationFor(width, height)
  const view = useMemo(() => {
    const frame = round ? framePlay(round, orientation) : frameIdle(orientation)
    return fitView(frame, width, height)
  }, [round, orientation, width, height])

  useLayoutEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || width === 0 || height === 0) return

    // Resizing the backing store also clears it, so only touch it on change.
    const deviceWidth = Math.round(width * dpr)
    const deviceHeight = Math.round(height * dpr)
    if (canvas.width !== deviceWidth) canvas.width = deviceWidth
    if (canvas.height !== deviceHeight) canvas.height = deviceHeight

    drawScene(ctx, { width, height, dpr, view, phase, round })
  }, [width, height, dpr, view, phase, round])

  return (
    <div ref={boxRef} className="pitch-box" data-orientation={orientation}>
      <canvas ref={canvasRef} className="pitch-canvas" role="img" aria-label={label} />
    </div>
  )
}
