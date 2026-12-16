import { useEffect, type Dispatch } from 'react'
import type { GameEvent, GameState } from '../../game/contracts'

/**
 * Keyboard play (U4):
 *
 *   decision:  ← or O = Onside   → or F = Offside
 *   review:    N = Next round (Enter also works when nothing else has focus)
 *
 * Shortcuts are ignored while the rules dialog is open, while typing in a
 * field, with modifier keys held, and on auto-repeat. Holding a key down can
 * therefore never answer two rounds in a row. The reducer independently
 * ignores any second DECIDE for the same round (CONTRACTS, rule 4).
 */
export function useKeyboardControls(state: GameState, dispatch: Dispatch<GameEvent>): void {
  const { phase, roundKey } = state

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return
      if (document.querySelector('dialog[open]')) return
      const target = event.target
      if (target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable="true"]')) return

      const key = event.key.toLowerCase()
      if (phase === 'decision') {
        const decision = key === 'arrowleft' || key === 'o' ? 'onside' : key === 'arrowright' || key === 'f' ? 'offside' : null
        if (!decision) return
        event.preventDefault()
        dispatch({ type: 'DECIDE', roundKey, decision, at: performance.now() })
        return
      }
      if (phase === 'review') {
        const onBody = target === document.body || target === document.documentElement
        if (key === 'n' || (key === 'enter' && onBody)) {
          event.preventDefault()
          dispatch({ type: 'NEXT_ROUND' })
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [phase, roundKey, dispatch])
}
