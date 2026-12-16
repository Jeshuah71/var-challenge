import { useEffect, type Dispatch } from 'react'
import type { GameEvent, GameState } from '../../game/contracts'

/**
 * PROVISIONAL (U2): completes the approach on the next frame, so the play is
 * shown frozen at the pass. U3 replaces this with the eased approach animation.
 *
 * The callback carries the roundKey read when it was scheduled. If the round
 * changes first (restart, next round), the reducer ignores it as stale.
 */
export function useApproach(state: GameState, dispatch: Dispatch<GameEvent>): void {
  const { phase, roundKey } = state

  useEffect(() => {
    if (phase !== 'approach') return
    const frame = requestAnimationFrame(() => {
      dispatch({ type: 'APPROACH_COMPLETE', roundKey, at: performance.now() })
    })
    return () => cancelAnimationFrame(frame)
  }, [phase, roundKey, dispatch])
}
