import { useEffect, useRef, useState, type Dispatch, type KeyboardEvent } from 'react'
import { TOTAL_ROUNDS, type GameEvent, type GameState, type RoundResult } from '../../game/contracts'
import { MEASUREMENT_NOTE, describeGap, explainResult, formatSeconds, reviewedResult, verdictWord } from '../selectors'
import { ArrowRightIcon, CheckIcon, ClockIcon, CrossIcon } from './Icons'

interface ActionAreaProps {
  state: GameState
  dispatch: Dispatch<GameEvent>
  /** From useReviewSequence: the verdict appears once the lines finish drawing. */
  verdictVisible: boolean
}

/**
 * The control strip under the pitch. It keeps a fixed minimum height in every
 * phase, so the pitch never jumps. Its content follows the phase:
 * how-it-works → decision buttons → VAR check → verdict.
 *
 * Every handler only dispatches a GameEvent. Timestamps come from
 * performance.now() at the moment of input, as the contract requires.
 */
export function ActionArea({ state, dispatch, verdictVisible }: ActionAreaProps) {
  const areaRef = useRef<HTMLDivElement>(null)
  const stage = state.phase === 'review' && verdictVisible ? 'verdict' : state.phase
  const previousStage = useRef(stage)

  // When a stage change removes the focused button, keyboard focus would fall
  // back to <body>. Keep it in the control strip instead. A panel's preferred
  // target has data-autofocus. Decision buttons never take focus on their own,
  // so a held Enter key cannot answer the next round by accident.
  useEffect(() => {
    const area = areaRef.current
    if (!area || previousStage.current === stage) return
    previousStage.current = stage
    const active = document.activeElement
    const focusLost = !active || active === document.body || active === area || !active.isConnected
    if (!focusLost) return
    const target = area.querySelector<HTMLElement>('[data-autofocus]') ?? area
    target.focus({ preventScroll: true })
  }, [stage])

  // The strip remounts when a match restarts from the results screen. The
  // results' focused button is gone by then, so focus would sit on <body>.
  // On the first page load (phase 'ready') nothing is moved.
  useEffect(() => {
    if (previousStage.current === 'ready') return
    const active = document.activeElement
    if (!active || active === document.body) areaRef.current?.focus({ preventScroll: true })
  }, [])

  const result = reviewedResult(state)
  return (
    <div ref={areaRef} className="action-area" tabIndex={-1} data-phase={state.phase}>
      {state.phase === 'ready' && <HowItWorks />}
      {(state.phase === 'approach' || state.phase === 'decision') && <DecisionControls state={state} dispatch={dispatch} />}
      {state.phase === 'review' && result && !verdictVisible && <VarCheck />}
      {state.phase === 'review' && result && verdictVisible && (
        <ReviewPanel state={state} result={result} onNext={() => dispatch({ type: 'NEXT_ROUND' })} />
      )}
    </div>
  )
}

function HowItWorks() {
  return (
    <ol className="steps" aria-label="How a round works">
      <li><span className="step-number">1</span>Watch the attack run toward goal.</li>
      <li><span className="step-number">2</span>The play freezes at the pass. Make your call.</li>
      <li><span className="step-number">3</span>The VAR lines show who was right.</li>
    </ol>
  )
}

function DecisionControls({ state, dispatch }: { state: GameState; dispatch: Dispatch<GameEvent> }) {
  // Buttons are present during the approach so the layout never jumps, but
  // they only accept input once the play is frozen ('decision').
  const enabled = state.phase === 'decision'
  const decide = (decision: 'onside' | 'offside') =>
    dispatch({ type: 'DECIDE', roundKey: state.roundKey, decision, at: performance.now() })

  return (
    <div className="decision" role="group" aria-label="Your call">
      <button
        type="button"
        className="button button-decision"
        disabled={!enabled}
        aria-keyshortcuts="ArrowLeft O"
        onClick={() => decide('onside')}
      >
        <DecisionGlyph side="onside" />
        <span className="decision-text">
          <span className="decision-label">Onside</span>
          <span className="decision-hint">Level or behind the line</span>
        </span>
        <kbd className="decision-key" aria-hidden="true">←</kbd>
      </button>
      <button
        type="button"
        className="button button-decision"
        disabled={!enabled}
        aria-keyshortcuts="ArrowRight F"
        onClick={() => decide('offside')}
      >
        <DecisionGlyph side="offside" />
        <span className="decision-text">
          <span className="decision-label">Offside</span>
          <span className="decision-hint">Beyond the line</span>
        </span>
        <kbd className="decision-key" aria-hidden="true">→</kbd>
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

/** Shown while the lines are drawn (about 0.8 s), like a broadcast "VAR check" graphic. */
function VarCheck() {
  return (
    <div className="var-check">
      <span className="var-check-pulse" aria-hidden="true" />
      <span className="var-check-label">VAR check</span>
      <span className="var-check-detail">Drawing the lines</span>
    </div>
  )
}

/**
 * How long Next stays inactive after the verdict appears. Next takes focus
 * as soon as the verdict shows, so without this an Enter pressed for the
 * previous screen, or a held Enter key, would skip a verdict the player
 * never saw (C7-05).
 */
export const NEXT_GUARD_MS = 400

function ReviewPanel({ state, result, onNext }: { state: GameState; result: RoundResult; onNext: () => void }) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const timer = window.setTimeout(() => setReady(true), NEXT_GUARD_MS)
    return () => window.clearTimeout(timer)
  }, [])
  // A held Enter key auto-repeats, and each repeat would activate the button.
  const ignoreRepeat = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault()
  }
  const last = state.roundIndex + 1 === TOTAL_ROUNDS
  const verdict = result.analysis.correctDecision
  const receiverId = state.round?.scenario.attacker.id ?? 0
  const outcome = result.answer === 'timeout' ? 'timeout' : result.correct ? 'correct' : 'incorrect'
  const outcomeText = {
    correct: `Correct · you called ${result.answer}`,
    incorrect: `Incorrect · you called ${result.answer}`,
    timeout: 'Time expired · counts as incorrect',
  }[outcome]

  return (
    <div className="review" data-outcome={outcome}>
      <div className="review-verdict">
        <p className="review-outcome">
          {outcome === 'correct' ? <CheckIcon /> : outcome === 'incorrect' ? <CrossIcon /> : <ClockIcon />}
          {outcomeText}
          {/* In narrow layouts the points move up here (see the container query in app.css). */}
          <span className="review-outcome-points"> · +{result.points}</span>
        </p>
        <p className="review-call-line">
          <span className="review-word" data-verdict={verdict}>{verdictWord(result.analysis)}</span>
          <span className="review-distance">{describeGap(result.analysis.marginCm)}</span>
        </p>
      </div>

      <div className="review-why">
        <p className="review-explanation">{explainResult(result, receiverId)}</p>
        <p className="review-note">{MEASUREMENT_NOTE}</p>
      </div>

      <div className="review-next">
        <p className="review-points">
          <span className="review-points-value">+{result.points}</span>
          <span className="review-points-label">
            {result.reactionMs === null ? 'points' : `points · ${formatSeconds(result.reactionMs)}`}
          </span>
        </p>
        <button
          type="button"
          className="button button-primary"
          data-autofocus
          data-next-round
          // aria-disabled, not disabled: the button keeps focus during the short guard.
          aria-disabled={!ready}
          onClick={() => { if (ready) onNext() }}
          onKeyDown={ignoreRepeat}
          aria-keyshortcuts="N"
        >
          {last ? 'See results' : 'Next round'}
          <ArrowRightIcon />
        </button>
      </div>
    </div>
  )
}
