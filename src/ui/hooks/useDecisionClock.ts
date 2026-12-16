import { useEffect, useState, type Dispatch } from 'react'
import { DECISION_WINDOW_MS, type GameEvent, type GameState } from '../../game/contracts'
import { getRemainingMs } from '../../game/machine'
import { reviewedResult } from '../selectors'

/** The clock re-renders at most this often. Ten steps a second is smooth for a 3 s window. */
const TICK_MS = 100

/**
 * Drives the decision countdown and reports the time left, in ms.
 * Returns null in practice mode, where the decision is untimed.
 *
 * The UI never computes the deadline itself. It asks the engine with
 * getRemainingMs() each frame and, at zero, dispatches TIMEOUT. If the frame
 * runs slightly early, the reducer ignores the TIMEOUT (CONTRACTS, rule 3)
 * and the next frame tries again.
 */
export function useDecisionClock(state: GameState, dispatch: Dispatch<GameEvent>): number | null {
  const windowMs = DECISION_WINDOW_MS[state.timingMode]
  // Tagged with the roundKey it belongs to, so a new round never flashes the
  // previous round's last value before its first tick.
  const [tick, setTick] = useState({ roundKey: -1, remaining: 0 })

  useEffect(() => {
    if (windowMs === null) return
    if (state.phase !== 'decision') return

    const { roundKey } = state
    let frame = 0
    const step = () => {
      const now = performance.now()
      const left = getRemainingMs(state, now) ?? 0
      // Round up so the display shows 3.0 at the start and reaches 0.0 only at the deadline.
      const remaining = Math.ceil(left / TICK_MS) * TICK_MS
      setTick(prev => (prev.roundKey === roundKey && prev.remaining === remaining ? prev : { roundKey, remaining }))
      if (left === 0) {
        dispatch({ type: 'TIMEOUT', roundKey, at: now })
        return
      }
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [state, windowMs, dispatch])

  if (windowMs === null) return null
  if (state.phase === 'decision') return tick.roundKey === state.roundKey ? tick.remaining : windowMs

  // During review the clock holds the time that was left when the call was
  // made. It reads the reducer's recorded reaction time, not the last frame,
  // so the frozen value is exact. A timeout has no reaction time and shows 0.
  const result = reviewedResult(state)
  if (result) return result.reactionMs === null ? 0 : Math.max(0, windowMs - result.reactionMs)
  return windowMs
}
