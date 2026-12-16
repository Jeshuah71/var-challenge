/**
 * The key above the pitch: who is who, and which way the attack goes.
 * Swatch colors come from the same tokens as the player markers.
 */
export function PitchCaption() {
  return (
    <div className="pitch-caption">
      <ul className="legend" aria-label="Legend">
        <li><span className="swatch swatch-attack" aria-hidden="true" />Attack</li>
        <li><span className="swatch swatch-defend" aria-hidden="true" />Defense</li>
        <li><span className="swatch swatch-keeper" aria-hidden="true" />Keeper</li>
        <li className="legend-receiver"><span className="swatch swatch-receiver" aria-hidden="true" />Receiver</li>
      </ul>
      <p className="direction">
        <span className="direction-label">Attacking direction</span>
        <svg className="direction-arrow" width="44" height="12" viewBox="0 0 44 12" aria-hidden="true" focusable="false">
          <path d="M1 6h39" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M35 1.5L41.5 6 35 10.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </p>
    </div>
  )
}
