import { DECISION_WINDOW_MS, type GameState } from '../game/contracts'
import { ActionArea } from './components/ActionArea'
import { Header } from './components/Header'
import { PitchCaption } from './components/PitchCaption'
import { Scoreboard } from './components/Scoreboard'
import { useApproach } from './hooks/useApproach'
import { useDecisionClock } from './hooks/useDecisionClock'
import { useGame } from './hooks/useGame'
import { announcePhase, currentStreak, describeWindow } from './selectors'

/** Text alternative for the canvas, by phase. */
function describePitch(state: GameState): string {
  const receiver = state.round?.scenario.attacker.id
  switch (state.phase) {
    case 'ready':
    case 'complete':
      return 'Soccer pitch, viewed from above. Attack goes from left to right.'
    case 'approach':
      return 'Play in progress. Attack goes from left to right.'
    case 'decision':
      return `Play frozen at the moment of the pass to number ${receiver}, who is ringed. Attack goes from left to right.`
    case 'review':
      return `Replay with VAR lines: orange marks the offside line and blue marks number ${receiver}.`
  }
}

export default function App() {
  const [state, dispatch] = useGame()
  useApproach(state, dispatch)
  const remainingMs = useDecisionClock(state, dispatch)

  const windowText = describeWindow(state.timingMode)

  return (
    <div className="app">
      <Header timingMode={state.timingMode} />

      <main className="stage">
        <Scoreboard
          roundIndex={state.roundIndex}
          difficulty={state.round?.difficulty ?? null}
          score={state.score}
          streak={currentStreak(state.results)}
          remainingMs={remainingMs}
          windowMs={DECISION_WINDOW_MS[state.timingMode]}
          clockRunning={state.phase === 'decision'}
        />

        <section className="pitch" aria-label="Pitch">
          <PitchCaption />
          <div className="pitch-frame">
            {/* The canvas arrives in U2. The box already reserves the pitch's space and aspect ratio. */}
            <div className="pitch-box" role="img" aria-label={describePitch(state)} />
            {state.phase === 'ready' && (
              <div className="pitch-intro">
                <p className="pitch-intro-eyebrow">10 rounds{windowText ? ` · ${windowText} per call` : ''}</p>
                <h2 className="pitch-intro-title">You are the VAR.</h2>
                <p className="pitch-intro-copy">
                  The play freezes at the pass. Decide if the ringed attacker is onside or offside, then see the lines.
                </p>
              </div>
            )}
          </div>
        </section>

        <ActionArea state={state} dispatch={dispatch} />
      </main>

      {/* Polite, so announcements never interrupt; atomic, so each is read in full. */}
      <p className="visually-hidden" role="status" aria-live="polite" aria-atomic="true">
        {announcePhase(state)}
      </p>
    </div>
  )
}
