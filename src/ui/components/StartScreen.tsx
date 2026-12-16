import type { TimingMode } from '../../game/contracts'
import { MODE_LABEL, modeWindowLabel, startTagline } from '../selectors'

const MODES: readonly TimingMode[] = ['standard', 'relaxed', 'practice']

const MODE_HINT: Readonly<Record<TimingMode, string>> = {
  standard: 'The broadcast pace',
  relaxed: 'Time to study the line',
  practice: 'No clock, no pressure',
}

interface StartScreenProps {
  mode: TimingMode
  seed: string
  onModeChange: (mode: TimingMode) => void
  onStart: () => void
}

/**
 * The introduction, laid over the darkened pitch. The timing modes are a
 * native radio group, so arrow keys move between them and screen readers
 * announce "1 of 3". No custom keyboard code is needed.
 */
export function StartScreen({ mode, seed, onModeChange, onStart }: StartScreenProps) {
  return (
    <div className="start">
      <h2 className="start-title" id="start-title">You are the VAR.</h2>
      <p className="start-tagline">{startTagline(mode)}</p>

      <fieldset className="modes">
        <legend className="visually-hidden">Timing mode</legend>
        {MODES.map(option => (
          <label key={option} className="mode" data-selected={option === mode}>
            <input
              type="radio"
              name="timing-mode"
              value={option}
              checked={option === mode}
              onChange={() => onModeChange(option)}
            />
            <span className="mode-name">{MODE_LABEL[option]}</span>
            <span className="mode-window">{modeWindowLabel(option)}</span>
            <span className="mode-hint">{MODE_HINT[option]}</span>
          </label>
        ))}
      </fieldset>

      <button type="button" className="button button-start" onClick={onStart} data-autofocus>
        Start Challenge
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" focusable="false">
          <path d="M3 9h11M10 4.5L14.5 9 10 13.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <p className="start-seed">
        Match code <span className="mono">{seed}</span>. The same code always plays the same ten calls.
      </p>
    </div>
  )
}
