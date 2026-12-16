import { useEffect, useRef, type Dispatch } from 'react'
import { TOTAL_ROUNDS, type GameEvent, type GameState } from '../../game/contracts'
import { computeStats } from '../../game/stats'
import { createSeed } from '../../game/seed'
import { describeVerdict, describeWindow, reviewedResult } from '../selectors'

interface ActionAreaProps {
  state: GameState
  dispatch: Dispatch<GameEvent>
}

const MODE_LABEL = { standard: 'Standard', relaxed: 'Relaxed', practice: 'Practice' } as const

/**
 * The control strip under the pitch. It always occupies the same space, and
 * its content follows the phase: start → decision buttons → review → results.
 *
 * Every handler only dispatches a GameEvent. Timestamps come from
 * performance.now() at the moment of input, as the contract requires.
 */
export function ActionArea({ state, dispatch }: ActionAreaProps) {
  const areaRef = useRef<HTMLDivElement>(null)
  const previousPhase = useRef(state.phase)

  // When a phase change removes the focused button, keyboard focus would fall
  // back to <body>. Keep it in the control strip instead. A panel's preferred
  // target has data-autofocus. Decision buttons never take focus on their own,
  // so a held Enter key cannot answer the next round by accident.
  useEffect(() => {
    const area = areaRef.current
    // Only react to real phase changes, never to the first render.
    if (!area || previousPhase.current === state.phase) return
    previousPhase.current = state.phase
    const active = document.activeElement
    if (active && active !== document.body && area.contains(active)) return
    if (active && active !== document.body && active.isConnected) return
    const target = area.querySelector<HTMLElement>('[data-autofocus]') ?? area
    target.focus({ preventScroll: true })
  }, [state.phase])

  return (
    <div ref={areaRef} className="action-area" tabIndex={-1} data-phase={state.phase}>
      {state.phase === 'ready' && <StartPanel state={state} dispatch={dispatch} />}
      {(state.phase === 'approach' || state.phase === 'decision') && (
        <DecisionControls state={state} dispatch={dispatch} />
      )}
      {state.phase === 'review' && <ReviewPanel state={state} dispatch={dispatch} />}
      {state.phase === 'complete' && <CompletePanel state={state} dispatch={dispatch} />}
    </div>
  )
}

function StartPanel({ state, dispatch }: ActionAreaProps) {
  const windowText = describeWindow(state.timingMode)
  return (
    <div className="panel panel-start">
      <p className="panel-meta">
        <span>Match code <strong className="mono">{state.seed}</strong></span>
        <span aria-hidden="true">·</span>
        <span>{MODE_LABEL[state.timingMode]}{windowText ? `, ${windowText} per call` : ', untimed'}</span>
      </p>
      <button
        type="button"
        className="button button-primary button-wide"
        data-autofocus
        onClick={() => dispatch({ type: 'START', seed: state.seed, timingMode: state.timingMode })}
      >
        Start match
      </button>
    </div>
  )
}

function DecisionControls({ state, dispatch }: ActionAreaProps) {
  // Buttons are present during the approach so the layout never jumps, but
  // they only accept input once the play is frozen ('decision').
  const enabled = state.phase === 'decision'
  const decide = (decision: 'onside' | 'offside') =>
    dispatch({ type: 'DECIDE', roundKey: state.roundKey, decision, at: performance.now() })

  return (
    <div className="decision" role="group" aria-label="Your call">
      <button type="button" className="button button-decision" disabled={!enabled} onClick={() => decide('onside')}>
        <DecisionGlyph side="onside" />
        <span className="decision-text">
          <span className="decision-label">Onside</span>
          <span className="decision-hint">Level or behind the line</span>
        </span>
      </button>
      <button type="button" className="button button-decision" disabled={!enabled} onClick={() => decide('offside')}>
        <DecisionGlyph side="offside" />
        <span className="decision-text">
          <span className="decision-label">Offside</span>
          <span className="decision-hint">Beyond the line</span>
        </span>
      </button>
    </div>
  )
}

/** A line with the player either level/behind it (onside) or past it (offside). */
function DecisionGlyph({ side }: { side: 'onside' | 'offside' }) {
  const cx = side === 'onside' ? 8 : 24
  return (
    <svg className="decision-glyph" width="32" height="32" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path d="M16 3v26" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeDasharray="3 3" />
      <circle cx={cx} cy="16" r="5.5" fill="currentColor" />
    </svg>
  )
}

/** PROVISIONAL (U2): plain verdict and next step. U5 adds the animated VAR reveal. */
function ReviewPanel({ state, dispatch }: ActionAreaProps) {
  const result = reviewedResult(state)
  if (!result) return null
  const last = state.roundIndex + 1 === TOTAL_ROUNDS
  const verdict = result.analysis.correctDecision

  return (
    <div className="panel panel-review">
      <div className="review-verdict">
        <span className="review-word">{verdict === 'offside' ? 'Offside' : 'Onside'}</span>
        <span className="review-detail">{describeVerdict(result.analysis.marginCm)}</span>
      </div>
      <div className="review-call" data-correct={result.correct}>
        <span className="review-call-label">
          {result.answer === 'timeout' ? 'Time expired' : `You called ${result.answer}`}
        </span>
        <span className="review-call-result">
          {result.correct ? 'Correct' : 'Incorrect'} · +{result.points}
        </span>
      </div>
      <button type="button" className="button button-primary" data-autofocus onClick={() => dispatch({ type: 'NEXT_ROUND' })}>
        {last ? 'See results' : 'Next round'}
      </button>
    </div>
  )
}

/** PROVISIONAL (U2): headline numbers only. U6 builds the full results screen. */
function CompletePanel({ state, dispatch }: ActionAreaProps) {
  const stats = computeStats(state.results)
  return (
    <div className="panel panel-complete">
      <div className="complete-summary">
        <span className="complete-title">Full time</span>
        <span className="complete-line">
          {stats.correct} / {stats.total} correct · {stats.score} pts · Best streak {stats.bestStreak}
        </span>
      </div>
      <div className="complete-actions">
        <button type="button" className="button button-secondary" onClick={() => dispatch({ type: 'RESTART' })}>
          Replay seed
        </button>
        <button
          type="button"
          className="button button-primary"
          data-autofocus
          onClick={() => dispatch({ type: 'START', seed: createSeed(Math.random), timingMode: state.timingMode })}
        >
          New match
        </button>
      </div>
    </div>
  )
}
