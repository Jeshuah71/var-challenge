import { useCallback, useState } from 'react'
import { DECISION_WINDOW_MS, type GameState, type TimingMode } from '../game/contracts'
import { createSeed } from '../game/seed'
import { ActionArea } from './components/ActionArea'
import { GameCanvas } from './components/GameCanvas'
import { Header } from './components/Header'
import { MagnifyIcon } from './components/Icons'
import { PitchCaption } from './components/PitchCaption'
import { ResultsScreen } from './components/ResultsScreen'
import { Scoreboard } from './components/Scoreboard'
import { StartScreen } from './components/StartScreen'
import { useDecisionClock } from './hooks/useDecisionClock'
import { useGame } from './hooks/useGame'
import { useKeyboardControls } from './hooks/useKeyboardControls'
import { useReducedMotion } from './hooks/useReducedMotion'
import { useReviewSequence } from './hooks/useReviewSequence'
import { announcePhase, currentStreak, reviewedResult } from './selectors'
import { usesPrecision } from './canvas/precision'
import { buildShareUrl } from './share'

/** Text alternative for the canvas, by phase. */
function describePitch(state: GameState, magnified: boolean): string {
  const receiver = state.round?.scenario.attacker.id
  switch (state.phase) {
    case 'ready':
    case 'complete':
      return 'Soccer pitch, viewed from above. Attack goes from left to right.'
    case 'approach':
      return 'Play in progress. The attack runs from left to right.'
    case 'decision': {
      const precision = state.round && usesPrecision(state.round)
        ? ' A precision strip under the pitch shows the receiver, every defender, the ball and the halfway line on one shared scale of at least 3 pixels per centimeter.'
        : ''
      return `Play frozen at the moment of the pass to number ${receiver}, who is ringed. Attack goes from left to right.${precision}`
    }
    case 'review':
      return magnified
        ? `Magnified VAR view. Crosshairs mark the measured centers of number ${receiver} and the player or ball that sets the line.`
        : `Replay with VAR lines: orange marks the offside line and blue marks number ${receiver}.`
  }
}

export default function App() {
  const [state, dispatch] = useGame()
  const reducedMotion = useReducedMotion()
  const remainingMs = useDecisionClock(state, dispatch)
  const sequence = useReviewSequence(state, reducedMotion)
  useKeyboardControls(state, dispatch)

  // Choices on the start screen. They reach the reducer only through START.
  const [setup, setSetup] = useState<{ seed: string; mode: TimingMode }>(() => ({
    seed: state.seed,
    mode: state.timingMode,
  }))

  const start = () => {
    dispatch({ type: 'START', seed: setup.seed, timingMode: setup.mode })
    // Keep the address bar shareable: reloading or copying it replays this match.
    window.history.replaceState(null, '', buildShareUrl(window.location.href, setup.seed, setup.mode))
  }
  const newMatch = () => {
    setSetup({ seed: createSeed(Math.random), mode: state.timingMode })
    dispatch({ type: 'RESET' })
  }

  const onApproachComplete = useCallback(
    (roundKey: number, at: number) => dispatch({ type: 'APPROACH_COMPLETE', roundKey, at }),
    [dispatch],
  )

  const shownMode = state.phase === 'ready' ? setup.mode : state.timingMode
  const result = reviewedResult(state)

  return (
    <div className="app" data-phase={state.phase}>
      <Header timingMode={shownMode} />

      <main className="stage">
        <Scoreboard
          roundIndex={state.roundIndex}
          difficulty={state.round?.difficulty ?? null}
          score={state.score}
          streak={currentStreak(state.results)}
          remainingMs={state.phase === 'ready' ? DECISION_WINDOW_MS[shownMode] : remainingMs}
          windowMs={DECISION_WINDOW_MS[shownMode]}
          clockRunning={state.phase === 'decision'}
          complete={state.phase === 'complete'}
        />

        {state.phase === 'complete' ? (
          <ResultsScreen state={state} onPlayAgain={() => dispatch({ type: 'RESTART' })} onNewMatch={newMatch} />
        ) : (
          <>
            <section className="pitch" aria-label="Pitch">
              <PitchCaption />
              <div className="pitch-frame">
                <GameCanvas
                  phase={state.phase}
                  round={state.round}
                  roundKey={state.roundKey}
                  result={result}
                  magnified={sequence.magnified}
                  magnifyChangedAt={sequence.magnifyChangedAt}
                  reducedMotion={reducedMotion}
                  onApproachComplete={onApproachComplete}
                  label={describePitch(state, sequence.magnified)}
                />
                {state.phase === 'ready' && (
                  <StartScreen
                    mode={setup.mode}
                    seed={setup.seed}
                    onModeChange={mode => setSetup(current => ({ ...current, mode }))}
                    onStart={start}
                  />
                )}
                {state.phase === 'review' && sequence.verdictVisible && (
                  <button
                    type="button"
                    className="magnify-toggle"
                    aria-pressed={sequence.magnified}
                    onClick={sequence.toggleMagnified}
                  >
                    <MagnifyIcon out={sequence.magnified} />
                    {sequence.magnified ? 'Full view' : 'Magnify'}
                  </button>
                )}
              </div>
            </section>

            <ActionArea state={state} dispatch={dispatch} verdictVisible={sequence.verdictVisible} />
          </>
        )}
      </main>

      {/* Polite, so announcements never interrupt; atomic, so each is read in full. */}
      <p className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
        {announcePhase(state)}
      </p>
    </div>
  )
}
