import type { DifficultyTier } from '../../game/contracts'
import { DIFFICULTY_LABEL, DIFFICULTY_LEVEL, formatClock, formatRound } from '../selectors'

interface ScoreboardProps {
  roundIndex: number
  difficulty: DifficultyTier | null
  score: number
  streak: number
  /** null in practice mode (untimed). */
  remainingMs: number | null
  windowMs: number | null
  clockRunning: boolean
  /** Full time: the clock cell shows "FT" instead of a countdown. */
  complete?: boolean
}

/**
 * Broadcast-style score strip. It is a description list, so screen readers
 * hear label/value pairs ("Score, 450"). The live region in App announces
 * phase changes; this strip updates silently to avoid constant chatter.
 */
export function Scoreboard(props: ScoreboardProps) {
  const { roundIndex, difficulty, score, streak, remainingMs, windowMs, clockRunning, complete = false } = props
  const round = formatRound(roundIndex)
  const level = difficulty ? DIFFICULTY_LEVEL[difficulty] : 0

  return (
    <section className="scoreboard" aria-label="Scoreboard">
      <dl className="scoreboard-grid">
        <div className="sb-cell sb-round">
          <dt>Round</dt>
          <dd>
            <span className="sb-value">{round.current}</span>
            <span className="sb-of" aria-label={`of ${round.total}`}>/ {round.total}</span>
          </dd>
        </div>

        <div className="sb-cell sb-level">
          <dt>Difficulty</dt>
          <dd>
            <span className="sb-pips" aria-hidden="true">
              {[1, 2, 3, 4].map(pip => (
                <span key={pip} className="sb-pip" data-on={pip <= level} />
              ))}
            </span>
            <span className="sb-level-name">{difficulty ? DIFFICULTY_LABEL[difficulty] : '—'}</span>
          </dd>
        </div>

        <div className="sb-cell sb-score">
          <dt>Score</dt>
          <dd><span className="sb-value">{score}</span></dd>
        </div>

        <div className="sb-cell sb-streak">
          <dt>Streak</dt>
          <dd><span className="sb-value">{streak}</span></dd>
        </div>

        <div className="sb-cell sb-clock" data-running={clockRunning} data-urgent={clockRunning && remainingMs !== null && remainingMs <= 1000}>
          <dt>Clock</dt>
          <dd>
            {complete ? (
              <span className="sb-clock-untimed">FT</span>
            ) : remainingMs === null || windowMs === null ? (
              <span className="sb-clock-untimed">Untimed</span>
            ) : (
              <>
                <span className="sb-value sb-clock-digits">
                  {formatClock(remainingMs)}<span className="sb-unit">s</span>
                </span>
                <CountdownSegments remainingMs={remainingMs} windowMs={windowMs} />
              </>
            )}
          </dd>
        </div>
      </dl>
    </section>
  )
}

/**
 * One segment per second of the window (3 in standard mode), draining right
 * to left. Seeing whole seconds disappear is quicker to read at a glance than
 * a single long bar.
 */
function CountdownSegments({ remainingMs, windowMs }: { remainingMs: number; windowMs: number }) {
  const seconds = Math.max(1, Math.round(windowMs / 1000))
  const msPerSegment = windowMs / seconds
  return (
    <span className="sb-segments" aria-hidden="true">
      {Array.from({ length: seconds }, (_, i) => {
        const fill = Math.min(1, Math.max(0, remainingMs / msPerSegment - i))
        return (
          <span key={i} className="sb-segment">
            <span className="sb-segment-fill" style={{ transform: `scaleX(${fill})` }} />
          </span>
        )
      })}
    </span>
  )
}
