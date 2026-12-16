import { useRef } from 'react'
import { describeWindow } from '../selectors'
import type { TimingMode } from '../../game/contracts'

/**
 * The rules, in a native <dialog>. showModal() gives focus trapping, Escape to
 * close and an inert background for free, so no custom focus code is needed.
 */
export function HowToPlay({ timingMode }: { timingMode: TimingMode }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const windowText = describeWindow(timingMode)

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="header-link"
        aria-haspopup="dialog"
        onClick={() => dialogRef.current?.showModal()}
      >
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" focusable="false">
          <circle cx="9" cy="9" r="7.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
          <path d="M6.9 7a2.15 2.15 0 1 1 3.1 1.95c-.6.3-1 .8-1 1.45v.35" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="9" cy="13" r="0.95" fill="currentColor" />
        </svg>
        How to play
      </button>

      <dialog
        ref={dialogRef}
        className="rules"
        aria-labelledby="rules-title"
        // Return focus to the button that opened the dialog. Not every browser does this for <dialog>.
        onClose={() => triggerRef.current?.focus()}
        // A click on the backdrop lands on the <dialog> itself, never on its content.
        onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close() }}
      >
        <div className="rules-body">
          <header className="rules-header">
            <h2 id="rules-title">How to play</h2>
            <button type="button" className="rules-close" onClick={() => dialogRef.current?.close()} aria-label="Close">
              <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
                <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
              </svg>
            </button>
          </header>

          <ol className="rules-steps">
            <li>
              <p><strong>Watch the play.</strong> Blue attacks toward the goal on the right. The ringed
              player is the one receiving the pass.</p>
            </li>
            <li>
              <p><strong>Make the call.</strong> The play freezes at the moment of the pass. Choose Onside or
              Offside{windowText ? ` within ${windowText}` : '. There is no clock, so take as long as you need'}.
              In hard and expert rounds, a precision strip under the pitch lines everyone up on one shared scale.</p>
            </li>
            <li>
              <p><strong>Check the replay.</strong> The VAR lines show the exact distance.{' '}
              {windowText
                ? 'Faster correct calls earn bonus points, and later rounds are closer.'
                : 'Practice has no speed bonus: each correct call scores its round’s base points. Later rounds are closer.'}</p>
            </li>
          </ol>

          <h3>The offside line</h3>
          <p>
            The receiver is offside when they are ahead of the line at the moment of the pass. The line is
            the furthest forward of the second-last defender, the ball and the halfway line. Level counts
            as onside. Distances are measured from the center of each player marker.
          </p>
        </div>
      </dialog>
    </>
  )
}
