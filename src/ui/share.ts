/**
 * Sharing a result (U6). Pure string builders plus one browser helper.
 *
 * A shared link carries only the seed and the timing mode. The seed fully
 * determines the ten scenarios (generateRound depends only on seed and round
 * index), so a friend who opens the link faces exactly the same calls.
 */

import { TOTAL_ROUNDS, type GameStats, type RoundResult, type TimingMode } from '../game/contracts'
import { MODE_LABEL, formatMargin, formatSeconds, modeWindowLabel, resultMark } from './selectors'

/** `base?seed=K7Q2MX&mode=standard`. Other query parameters on `base` are kept. */
export function buildShareUrl(base: string, seed: string, mode: TimingMode): string {
  const url = new URL(base)
  url.searchParams.set('seed', seed)
  url.searchParams.set('mode', mode)
  url.hash = ''
  return url.toString()
}

export interface ShareInput {
  seed: string
  timingMode: TimingMode
  stats: GameStats
  results: readonly RoundResult[]
}

/**
 * Plain text that pastes cleanly anywhere, including LinkedIn. It uses text
 * symbols (✓ ✕ –) rather than emoji, and always states the timing mode,
 * because scores are only comparable within one mode.
 */
export function buildShareText({ seed, timingMode, stats, results }: ShareInput): string {
  const mode = `${MODE_LABEL[timingMode]} (${modeWindowLabel(timingMode)})`
  const lines = [
    `VAR Challenge: ${stats.correct}/${TOTAL_ROUNDS} correct, ${stats.score} points`,
    `${results.map(resultMark).join(' ')}`,
    `Mode: ${mode} · Seed: ${seed}`,
  ]
  if (stats.closestCorrectCm !== null) lines.push(`Closest correct call: ${formatMargin(stats.closestCorrectCm)}`)
  if (stats.averageReactionMs !== null) lines.push(`Average reaction: ${formatSeconds(stats.averageReactionMs)}`)
  lines.push('Can you beat it on the same ten calls?')
  return lines.join('\n')
}

export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed'

/**
 * Uses the native share sheet when the browser has one (most phones), and
 * otherwise copies to the clipboard. Closing the share sheet is a choice, not
 * an error, so it is reported as 'cancelled'.
 */
export async function shareOrCopy(payload: { title: string; text: string; url: string }): Promise<ShareOutcome> {
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share(payload)
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
      // Some desktop browsers expose share() but refuse it. Fall back to copying.
    }
  }
  return copyText(`${payload.text}\n${payload.url}`)
}

export async function copyText(text: string): Promise<ShareOutcome> {
  try {
    await navigator.clipboard.writeText(text)
    return 'copied'
  } catch {
    return 'failed'
  }
}
