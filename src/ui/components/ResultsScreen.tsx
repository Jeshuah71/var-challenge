import { useEffect, useMemo, useRef, useState } from 'react'
import { TOTAL_ROUNDS, type GameState } from '../../game/contracts'
import { computeStats } from '../../game/stats'
import { downloadResultsCard } from '../resultsCard'
import {
  DIFFICULTY_LABEL,
  difficultyBreakdown,
  MODE_LABEL,
  describeVerdict,
  formatMargin,
  formatSeconds,
  modeWindowLabel,
  refereeRank,
  resultMark,
} from '../selectors'
import { buildShareText, buildShareUrl, copyText, shareOrCopy, type ShareOutcome } from '../share'

interface ResultsScreenProps {
  state: GameState
  onPlayAgain: () => void
  onNewMatch: () => void
}

const STATUS_TEXT: Record<ShareOutcome | 'downloaded' | 'download-failed' | 'challenge-copied', string> = {
  shared: 'Shared.',
  copied: 'Results copied to the clipboard.',
  'challenge-copied': 'Challenge link copied. Send it to a friend to play the same ten calls.',
  cancelled: '',
  failed: 'Sharing is not available here. Copy the link from the address bar instead.',
  downloaded: 'Results card downloaded.',
  'download-failed': 'This browser could not create the image.',
}

/**
 * Full time (U6). Every number comes from computeStats(state.results), the
 * engine's own summary, so timeouts and rounds without an answer are counted
 * exactly as the engine scores them.
 */
export function ResultsScreen({ state, onPlayAgain, onNewMatch }: ResultsScreenProps) {
  const stats = useMemo(() => computeStats(state.results), [state.results])
  const rank = refereeRank(stats)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const [status, setStatus] = useState('')

  // Move focus to the heading when the results appear, so screen readers
  // start reading from the top, and Tab moves on to the actions.
  useEffect(() => headingRef.current?.focus({ preventScroll: true }), [])

  const shareUrl = buildShareUrl(window.location.href, state.seed, state.timingMode)
  const shareInput = { seed: state.seed, timingMode: state.timingMode, stats, results: state.results }

  const share = async () => {
    const outcome = await shareOrCopy({ title: 'VAR Challenge', text: buildShareText(shareInput), url: shareUrl })
    setStatus(STATUS_TEXT[outcome])
  }
  const challenge = async () => {
    const outcome = await copyText(shareUrl)
    setStatus(outcome === 'copied' ? STATUS_TEXT['challenge-copied'] : STATUS_TEXT.failed)
  }
  const download = async () => {
    setStatus(STATUS_TEXT[(await downloadResultsCard(shareInput)) ? 'downloaded' : 'download-failed'])
  }

  const facts: Array<[string, string]> = [
    ['Correct', `${stats.correct} / ${TOTAL_ROUNDS}`],
    ['Accuracy', `${Math.round(stats.accuracy * 100)}%`],
    ['Avg reaction', formatSeconds(stats.averageReactionMs)],
    ['Best streak', String(stats.bestStreak)],
    ['Closest correct call', stats.closestCorrectCm === null ? '—' : formatMargin(stats.closestCorrectCm)],
    ['Timeouts', String(stats.timeouts)],
  ]

  return (
    <section className="results" aria-labelledby="results-title">
      <div className="results-hero">
        <p className="results-eyebrow">
          Full time · {MODE_LABEL[state.timingMode]} {modeWindowLabel(state.timingMode)} ·{' '}
          <span className="results-seed-group">Seed <span className="mono results-seed">{state.seed}</span></span>
        </p>
        <h2 className="results-title" id="results-title" ref={headingRef} tabIndex={-1}>
          {rank.title}
        </h2>
        <p className="results-blurb">{rank.blurb}</p>
        <p className="results-score">
          <span className="results-score-value">{stats.score}</span>
          <span className="results-score-label">points</span>
        </p>

        <dl className="results-facts">
          {facts.map(([label, value]) => (
            <div key={label} className="results-fact">
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>

        <dl className="results-tiers" aria-label="Correct calls by difficulty">
          {difficultyBreakdown(stats).map(({ tier, label, correct, total }) => (
            <div key={tier} className="results-tier" data-tier={tier}>
              <dt>{label}</dt>
              <dd>
                <span className="results-tier-score">{correct}/{total}</span>
                <span className="results-tier-bar" aria-hidden="true">
                  <span style={{ transform: `scaleX(${total === 0 ? 0 : correct / total})` }} />
                </span>
              </dd>
            </div>
          ))}
        </dl>

        <ol className="results-rounds" aria-label="Round by round">
          {state.results.map(result => {
            const mark = resultMark(result)
            const outcome = mark === '✓' ? 'correct' : mark === '✕' ? 'incorrect' : 'timeout'
            return (
              <li key={result.roundIndex} className="results-round" data-outcome={outcome}>
                <span className="results-round-number">{String(result.roundIndex + 1).padStart(2, '0')}</span>
                <span className="results-round-mark" aria-hidden="true">{mark}</span>
                <span className="visually-hidden">
                  {outcome === 'timeout' ? 'Timed out' : outcome === 'correct' ? 'Correct' : 'Incorrect'}.{' '}
                  {DIFFICULTY_LABEL[result.difficulty]}. {describeVerdict(result.analysis)}.
                </span>
                <span className="results-round-margin" aria-hidden="true">
                  {result.analysis.marginCm === 0 ? 'Level' : formatMargin(result.analysis.marginCm)}
                </span>
              </li>
            )
          })}
        </ol>
      </div>

      <div className="results-actions">
        <button type="button" className="button button-primary" onClick={onPlayAgain}>Play again</button>
        <button type="button" className="button button-secondary" onClick={challenge}>Challenge a friend</button>
        <button type="button" className="button button-secondary" onClick={share}>Share results</button>
        <button type="button" className="button button-secondary" onClick={download}>Download card</button>
        <button type="button" className="button button-ghost" onClick={onNewMatch}>New match</button>
      </div>
      <p className="results-status" role="status" aria-live="polite">{status}</p>
    </section>
  )
}
