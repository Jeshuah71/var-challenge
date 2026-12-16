/**
 * The downloadable results card (U6): a 1200 × 630 PNG, the standard
 * link-preview size used by LinkedIn and most social sites.
 *
 * It is drawn with the Canvas 2D API, so no screenshot library or extra
 * dependency is needed. Colors repeat the design tokens in tokens.css,
 * because canvas cannot read CSS custom properties.
 */

import { TOTAL_ROUNDS, type GameStats, type RoundResult, type TimingMode } from '../game/contracts'
import { MODE_LABEL, formatMargin, formatSeconds, modeWindowLabel, refereeRank, resultMark } from './selectors'

export const CARD_WIDTH = 1200
export const CARD_HEIGHT = 630

const NAVY = '#0a1633'
const NAVY_CELL = '#12224a'
const MUTED = '#a9b4cf'
const WHITE = '#ffffff'
const REFERENCE = '#fb923c'
const ATTACKER = '#38bdf8'
const CORRECT = '#4ade80'
const INCORRECT = '#f87171'
const FONT = '"SF Pro Display", -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif'

interface CardInput {
  seed: string
  timingMode: TimingMode
  stats: GameStats
  results: readonly RoundResult[]
}

export function drawResultsCard(ctx: CanvasRenderingContext2D, { seed, timingMode, stats, results }: CardInput): void {
  const rank = refereeRank(stats)
  ctx.fillStyle = NAVY
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT)

  // The two VAR lines from the logo, large and faint, as the card's signature.
  ctx.globalAlpha = 0.14
  ctx.fillStyle = REFERENCE
  ctx.fillRect(860, 0, 22, CARD_HEIGHT)
  ctx.fillStyle = ATTACKER
  ctx.fillRect(930, 0, 22, CARD_HEIGHT)
  ctx.globalAlpha = 1

  drawMark(ctx, 72, 64, 44)
  ctx.fillStyle = WHITE
  ctx.font = `800 30px ${FONT}`
  ctx.textBaseline = 'middle'
  ctx.fillText('VAR', 132, 87)
  const varWidth = ctx.measureText('VAR ').width
  ctx.font = `500 30px ${FONT}`
  ctx.fillStyle = MUTED
  ctx.fillText('Challenge', 132 + varWidth, 87)

  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = MUTED
  ctx.font = `700 22px ${FONT}`
  ctx.fillText(`${MODE_LABEL[timingMode].toUpperCase()} · ${modeWindowLabel(timingMode).toUpperCase()} · SEED ${seed}`, 72, 186)

  ctx.fillStyle = WHITE
  ctx.font = `850 72px ${FONT}`
  ctx.fillText(rank.title, 72, 262)

  ctx.font = `800 120px ${FONT}`
  ctx.fillText(String(stats.score), 72, 392)
  const scoreWidth = ctx.measureText(String(stats.score)).width
  ctx.font = `700 32px ${FONT}`
  ctx.fillStyle = MUTED
  ctx.fillText('points', 72 + scoreWidth + 18, 392)

  const cells: Array<[string, string]> = [
    ['Correct', `${stats.correct}/${TOTAL_ROUNDS}`],
    ['Accuracy', `${Math.round(stats.accuracy * 100)}%`],
    ['Avg reaction', formatSeconds(stats.averageReactionMs)],
    ['Best streak', String(stats.bestStreak)],
    ['Closest call', stats.closestCorrectCm === null ? '—' : formatMargin(stats.closestCorrectCm)],
  ]
  const cellWidth = 200
  cells.forEach(([label, value], i) => {
    const x = 72 + i * (cellWidth + 12)
    ctx.fillStyle = NAVY_CELL
    ctx.fillRect(x, 440, cellWidth, 92)
    ctx.fillStyle = MUTED
    ctx.font = `700 17px ${FONT}`
    ctx.fillText(label.toUpperCase(), x + 18, 474)
    ctx.fillStyle = WHITE
    ctx.font = `800 34px ${FONT}`
    ctx.fillText(value, x + 18, 516)
  })

  // Round-by-round strip, with a symbol as well as a color for each round.
  results.forEach((result, i) => {
    const x = 72 + i * 50
    const mark = resultMark(result)
    ctx.fillStyle = mark === '✓' ? CORRECT : mark === '✕' ? INCORRECT : MUTED
    ctx.fillRect(x, 566, 40, 6)
    ctx.font = `800 20px ${FONT}`
    ctx.textAlign = 'center'
    ctx.fillText(mark, x + 20, 600)
    ctx.textAlign = 'left'
  })

  ctx.fillStyle = MUTED
  ctx.font = `600 20px ${FONT}`
  ctx.textAlign = 'right'
  ctx.fillText('Can you beat it on the same ten calls?', CARD_WIDTH - 72, 600)
  ctx.textAlign = 'left'
}

/** The logo mark at (x, y) with the given size, drawn to match Logo.tsx. */
function drawMark(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  const s = size / 32
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(s, s)
  ctx.fillStyle = WHITE
  ctx.globalAlpha = 0.08
  ctx.beginPath()
  ctx.roundRect(0, 0, 32, 32, 8)
  ctx.fill()
  ctx.globalAlpha = 1
  ctx.strokeStyle = WHITE
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.roundRect(5.75, 9.75, 20.5, 12.5, 1.25)
  ctx.stroke()
  ctx.lineCap = 'round'
  ctx.lineWidth = 2.5
  ctx.strokeStyle = REFERENCE
  ctx.beginPath()
  ctx.moveTo(13, 6)
  ctx.lineTo(13, 26)
  ctx.stroke()
  ctx.strokeStyle = ATTACKER
  ctx.beginPath()
  ctx.moveTo(19.5, 6)
  ctx.lineTo(19.5, 26)
  ctx.stroke()
  ctx.restore()
}

/** Renders the card offscreen and starts a PNG download. Returns false if the browser cannot. */
export async function downloadResultsCard(input: CardInput): Promise<boolean> {
  const canvas = document.createElement('canvas')
  canvas.width = CARD_WIDTH
  canvas.height = CARD_HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) return false
  drawResultsCard(ctx, input)
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
  if (!blob) return false
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `var-challenge-${input.seed}.png`
  link.click()
  // Give the browser a moment to start the download before the URL is released.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  return true
}
