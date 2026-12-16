import { useCallback, useEffect, useState } from 'react'
import type { GameState } from '../../game/contracts'
import { AUTO_MAGNIFY_AT_MS, REVEAL, isCloseCall } from '../canvas/timeline'
import { reviewedResult } from '../selectors'

interface Sequence {
  /** The roundKey this state belongs to. Anything else counts as a fresh review. */
  roundKey: number
  verdictVisible: boolean
  magnified: boolean
  /** Set once the player toggles the view, which cancels the automatic zoom. */
  userChose: boolean
  changedAt: number
}

export interface ReviewSequence {
  verdictVisible: boolean
  magnified: boolean
  magnifyChangedAt: number
  closeCall: boolean
  toggleMagnified: () => void
}

/**
 * Times the broadcast sequence after a call (U5/U5b):
 *
 * - The verdict panel appears once the lines have finished drawing (REVEAL.verdictAt).
 * - Close calls then switch to the magnified view automatically, unless the
 *   player already chose a view themselves.
 *
 * Each timer is tied to the roundKey it was scheduled for, and every state
 * entry records its roundKey. A late timer from an earlier round therefore
 * changes nothing in the current one.
 */
export function useReviewSequence(state: GameState, reducedMotion: boolean): ReviewSequence {
  const result = reviewedResult(state)
  const { roundKey } = state
  const closeCall = result !== null && state.round !== null && isCloseCall(result.analysis, state.round.difficulty)
  const [sequence, setSequence] = useState<Sequence>({
    roundKey: -1, verdictVisible: false, magnified: false, userChose: false, changedAt: 0,
  })

  const inReview = result !== null
  useEffect(() => {
    if (!inReview) return
    const update = (patch: (current: Sequence) => Partial<Sequence>) =>
      setSequence(current => {
        const base: Sequence = current.roundKey === roundKey
          ? current
          : { roundKey, verdictVisible: false, magnified: false, userChose: false, changedAt: 0 }
        return { ...base, ...patch(base) }
      })

    const timers = [
      window.setTimeout(() => update(() => ({ verdictVisible: true })), reducedMotion ? 0 : REVEAL.verdictAt),
    ]
    if (closeCall) {
      timers.push(window.setTimeout(
        () => update(current => (current.userChose ? {} : { magnified: true, changedAt: performance.now() })),
        reducedMotion ? 0 : AUTO_MAGNIFY_AT_MS,
      ))
    }
    return () => timers.forEach(timer => window.clearTimeout(timer))
  }, [inReview, roundKey, closeCall, reducedMotion])

  const current = sequence.roundKey === roundKey && inReview ? sequence : null

  const toggleMagnified = useCallback(() => {
    setSequence(prev => {
      const base = prev.roundKey === roundKey ? prev : { roundKey, verdictVisible: true, magnified: false, userChose: false, changedAt: 0 }
      return { ...base, magnified: !base.magnified, userChose: true, changedAt: performance.now() }
    })
  }, [roundKey])

  return {
    verdictVisible: current?.verdictVisible ?? false,
    magnified: current?.magnified ?? false,
    magnifyChangedAt: current?.changedAt ?? 0,
    closeCall,
    toggleMagnified,
  }
}
