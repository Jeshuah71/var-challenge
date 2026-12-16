// @vitest-environment jsdom
/**
 * Integration tests: the real App, the real reducer, the real generator.
 * Only the clock is fake (timers, requestAnimationFrame and performance.now),
 * so a whole ten-round match runs in milliseconds and deterministically.
 */
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { analyzeScenario } from '../game/analysis'
import { TOTAL_ROUNDS, type GamePhase } from '../game/contracts'
import { generateRound } from '../game/generator'
import App from './App'
import { NEXT_GUARD_MS } from './components/ActionArea'
import { explainResult } from './selectors'

const SEED = 'TEST01'

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance', 'Date'],
  })
})
afterEach(() => {
  vi.useRealTimers()
  window.history.replaceState(null, '', '/')
})

function renderApp(query = `?seed=${SEED}&mode=standard`) {
  window.history.replaceState(null, '', `/var-challenge/${query}`)
  return render(<App />)
}

const advance = (ms: number) => act(() => { vi.advanceTimersByTime(ms) })
const phase = (): GamePhase | undefined => {
  const value = document.querySelector<HTMLElement>('.app')?.dataset.phase
  return value === 'ready' || value === 'approach' || value === 'decision' || value === 'review' || value === 'complete' ? value : undefined
}
/**
 * Text of a required element. It throws instead of returning '' when the
 * element is missing, so a negative assertion such as "the live region does
 * not mention a verdict" cannot pass just because nothing was found.
 */
function requiredText(selector: string): string {
  const element = document.querySelector(selector)
  if (!element) throw new Error(`Expected ${selector} to be rendered`)
  return element.textContent ?? ''
}
const liveRegion = () => requiredText('.app > [role="status"]')
const correctAnswer = (seed: string, roundIndex: number) => analyzeScenario(generateRound(seed, roundIndex).scenario).correctDecision
const wrong = (decision: 'onside' | 'offside') => (decision === 'onside' ? 'offside' : 'onside')

function start() {
  fireEvent.click(screen.getByRole('button', { name: /start challenge/i }))
}
/**
 * Runs the approach animation frame by frame and stops on the frame where the
 * decision begins, so timing assertions afterwards are exact. Approaches last
 * at most 1.8 s.
 */
function finishApproach() {
  for (let elapsed = 0; elapsed < 2000 && phase() !== 'decision'; elapsed += 16) advance(16)
  expect(phase()).toBe('decision')
}
function decide(decision: 'onside' | 'offside') {
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${decision}`, 'i') }))
}
/**
 * Waits for the reveal to show the verdict (760 ms) and for Next to accept
 * input (NEXT_GUARD_MS later).
 */
function finishReveal() {
  // Two steps, as in a browser: the review panel mounts when the verdict
  // appears, and only then does its input guard start counting.
  advance(800)
  expect(document.querySelector('.review')).not.toBeNull()
  advance(NEXT_GUARD_MS + 10)
}
function next() {
  fireEvent.click(screen.getByRole('button', { name: /next round|see results/i }))
}

describe('starting a match', () => {
  it('shows the start screen with the seed from the URL and the three timing modes', () => {
    renderApp(`?seed=repro1&mode=relaxed`)
    expect(screen.getByRole('heading', { name: 'You are the VAR.' })).toBeTruthy()
    expect(screen.getByText('10 rounds. 10 seconds. Every centimeter matters.')).toBeTruthy()
    expect(screen.getByText('REPRO1')).toBeTruthy()
    const radios = screen.getAllByRole('radio')
    expect(radios.map(r => (r as HTMLInputElement).value)).toEqual(['standard', 'relaxed', 'practice'])
    expect((screen.getByRole('radio', { name: /relaxed/i }) as HTMLInputElement).checked).toBe(true)
  })

  it('adapts the tagline to the selected mode', () => {
    renderApp()
    fireEvent.click(screen.getByRole('radio', { name: /practice/i }))
    expect(screen.getByText('10 rounds. No clock. Every centimeter matters.')).toBeTruthy()
  })

  it('animates the approach, then freezes and enables the decision buttons', () => {
    renderApp()
    start()
    expect(phase()).toBe('approach')
    expect((screen.getByRole('button', { name: /^onside/i }) as HTMLButtonElement).disabled).toBe(true)
    advance(600)
    expect(phase()).toBe('approach')
    finishApproach()
    expect((screen.getByRole('button', { name: /^onside/i }) as HTMLButtonElement).disabled).toBe(false)
    expect(liveRegion()).toMatch(/Is number 9 onside or offside\? You have 3 seconds/)
  })

  it('writes the seed and mode into the address bar so the match can be shared', () => {
    renderApp()
    fireEvent.click(screen.getByRole('radio', { name: /relaxed/i }))
    start()
    expect(window.location.search).toBe(`?seed=${SEED}&mode=relaxed`)
  })
})

describe('decisions and the VAR reveal', () => {
  it('scores a correct call and explains it from the engine analysis', () => {
    renderApp()
    start()
    finishApproach()
    const answer = correctAnswer(SEED, 0)
    decide(answer)
    expect(phase()).toBe('review')
    // The verdict is held back while the lines draw.
    expect(screen.getByText('VAR check')).toBeTruthy()
    expect(document.querySelector('.review')).toBeNull()
    finishReveal()
    const review = document.querySelector<HTMLElement>('.review')
    if (!review) throw new Error('no review')
    expect(review.dataset.outcome).toBe('correct')
    expect(within(review).getByText(new RegExp(`Correct · you called ${answer}`))).toBeTruthy()
    expect(within(review).getByText(answer === 'offside' ? 'Offside' : 'Onside')).toBeTruthy()

    const analysis = analyzeScenario(generateRound(SEED, 0).scenario)
    const result = { roundIndex: 0, difficulty: 'easy' as const, answer, correct: true, reactionMs: 0, points: 0, analysis }
    expect(within(review).getByText(explainResult(result, 9))).toBeTruthy()
    expect(Number(review.querySelector('.review-points-value')?.textContent?.replace('+', ''))).toBeGreaterThan(100)
  })

  it('marks an incorrect call and awards nothing', () => {
    renderApp()
    start()
    finishApproach()
    decide(wrong(correctAnswer(SEED, 0)))
    finishReveal()
    const review = document.querySelector<HTMLElement>('.review')
    expect(review?.dataset.outcome).toBe('incorrect')
    expect(review?.querySelector('.review-points-value')?.textContent).toBe('+0')
  })

  it('counts only the first call: a double tap cannot score twice', () => {
    renderApp()
    start()
    finishApproach()
    const answer = correctAnswer(SEED, 0)
    decide(answer)
    // The buttons are gone once the round is under review, so a second tap has nothing to hit.
    expect(screen.queryByRole('button', { name: /^offside/i })).toBeNull()
    finishReveal()
    expect(document.querySelectorAll('.review')).toHaveLength(1)
  })
})

describe('timing modes', () => {
  it('standard: times out after exactly 3 seconds and counts it as incorrect', () => {
    renderApp()
    start()
    finishApproach()
    advance(2900)
    expect(phase()).toBe('decision')
    advance(200)
    expect(phase()).toBe('review')
    finishReveal()
    expect(document.querySelector<HTMLElement>('.review')?.dataset.outcome).toBe('timeout')
    expect(screen.getByText(/Time expired · counts as incorrect/)).toBeTruthy()
  })

  it('relaxed: allows 10 seconds', () => {
    renderApp(`?seed=${SEED}&mode=relaxed`)
    start()
    finishApproach()
    advance(9800)
    expect(phase()).toBe('decision')
    advance(300)
    expect(phase()).toBe('review')
  })

  it('practice: never times out and shows no countdown', () => {
    renderApp(`?seed=${SEED}&mode=practice`)
    start()
    finishApproach()
    expect(document.querySelector('.sb-clock')?.textContent).toContain('Untimed')
    advance(60_000)
    expect(phase()).toBe('decision')
  })

  it('freezes the clock at the moment of the call during review', () => {
    renderApp()
    start()
    finishApproach()
    advance(1000)
    decide('onside')
    advance(1500)
    // 3 s window − 1 s reaction = 2.0 s left, held for the whole review.
    expect(document.querySelector('.sb-clock-digits')?.textContent).toBe('2.0s')
  })
})

describe('How to play (C7-07)', () => {
  const rulesText = () => requiredText('.rules')

  it('describes the clock and the speed bonus in timed modes', () => {
    renderApp()
    fireEvent.click(screen.getByRole('button', { name: /how to play/i }))
    expect(rulesText()).toContain('within 3 seconds')
    expect(rulesText()).toContain('Faster correct calls earn bonus points')
  })

  it('promises neither a clock nor a speed bonus in practice mode', () => {
    renderApp(`?seed=${SEED}&mode=practice`)
    fireEvent.click(screen.getByRole('button', { name: /how to play/i }))
    expect(rulesText()).toContain('There is no clock')
    expect(rulesText()).toContain('Practice has no speed bonus')
    expect(rulesText()).not.toContain('Faster correct calls earn bonus points')
    expect(rulesText()).not.toMatch(/within \d+ seconds/)
  })

  it('follows the mode chosen on the start screen', () => {
    renderApp()
    fireEvent.click(screen.getByRole('radio', { name: /practice/i }))
    fireEvent.click(screen.getByRole('button', { name: /how to play/i }))
    expect(rulesText()).toContain('Practice has no speed bonus')
  })
})

describe('keyboard controls', () => {
  it('ignores keys during the approach, then answers with the arrow keys', () => {
    renderApp()
    start()
    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    expect(phase()).toBe('approach')
    finishApproach()
    fireEvent.keyDown(window, { key: 'ArrowRight' })
    expect(phase()).toBe('review')
    finishReveal()
    expect(screen.getByText(/you called offside/)).toBeTruthy()
  })

  it('accepts O and F, ignores auto-repeat, and moves on with N', () => {
    renderApp()
    start()
    finishApproach()
    fireEvent.keyDown(window, { key: 'o', repeat: true })
    expect(phase()).toBe('decision')
    fireEvent.keyDown(window, { key: 'o' })
    finishReveal()
    expect(screen.getByText(/you called onside/)).toBeTruthy()
    fireEvent.keyDown(window, { key: 'n' })
    expect(phase()).toBe('approach')
    expect(document.querySelector('.sb-round .sb-value')?.textContent).toBe('02')
  })

  it('ignores shortcuts while the rules dialog is open, and returns focus when it closes', () => {
    renderApp()
    start()
    finishApproach()
    const trigger = screen.getByRole('button', { name: /how to play/i })
    fireEvent.click(trigger)
    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    expect(phase()).toBe('decision')
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(document.activeElement).toBe(trigger)
  })
})

describe('a full ten-round match', () => {
  function playMatch(plan: (i: number) => 'correct' | 'wrong' | 'timeout') {
    for (let i = 0; i < TOTAL_ROUNDS; i++) {
      finishApproach()
      const choice = plan(i)
      if (choice === 'timeout') advance(3100)
      else decide(choice === 'correct' ? correctAnswer(SEED, i) : wrong(correctAnswer(SEED, i)))
      finishReveal()
      next()
    }
    expect(phase()).toBe('complete')
  }

  it('reaches the results with accurate stats, mode and seed', () => {
    renderApp()
    start()
    playMatch(i => (i === 1 ? 'wrong' : i === 4 ? 'timeout' : 'correct'))
    const facts = Object.fromEntries(
      [...document.querySelectorAll('.results-fact')].map(f => [f.querySelector('dt')?.textContent, f.querySelector('dd')?.textContent]),
    )
    expect(facts.Correct).toBe('8 / 10')
    expect(facts.Accuracy).toBe('80%')
    expect(facts.Timeouts).toBe('1')
    expect(facts['Best streak']).toBe('5')
    expect(screen.getByRole('heading', { name: 'International referee' })).toBeTruthy()
    expect(document.querySelector('.results-eyebrow')?.textContent).toContain(`Standard 3 s · Seed ${SEED}`)
    const marks = [...document.querySelectorAll('.results-round-mark')].map(m => m.textContent)
    expect(marks).toEqual(['✓', '✕', '✓', '✓', '–', '✓', '✓', '✓', '✓', '✓'])
    // C7-02: per-tier breakdown on the results screen (round 2 easy wrong, round 5 medium timeout).
    const tiers = [...document.querySelectorAll('.results-tier')].map(t => `${t.querySelector('dt')?.textContent} ${t.querySelector('.results-tier-score')?.textContent}`)
    expect(tiers).toEqual(['Easy 2/3', 'Medium 2/3', 'Hard 2/2', 'Expert 2/2'])
    const score = Number(document.querySelector('.results-score-value')?.textContent)
    expect(score).toBe(Number(document.querySelector('.sb-score .sb-value')?.textContent))
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'International referee' }))
  })

  it('handles a match with no answers at all', () => {
    renderApp()
    start()
    playMatch(() => 'timeout')
    const facts = Object.fromEntries(
      [...document.querySelectorAll('.results-fact')].map(f => [f.querySelector('dt')?.textContent, f.querySelector('dd')?.textContent]),
    )
    expect(facts).toMatchObject({ Correct: '0 / 10', Accuracy: '0%', 'Avg reaction': '—', 'Closest correct call': '—', Timeouts: '10' })
    expect([...document.querySelectorAll('.results-tier-score')].map(t => t.textContent)).toEqual(['0/3', '0/3', '0/2', '0/2'])
    expect(document.querySelector('.results-score-value')?.textContent).toBe('0')
  })

  it('replays the same seed with Play again, and starts fresh with New match', () => {
    renderApp()
    start()
    playMatch(() => 'correct')
    expect([...document.querySelectorAll('.results-tier-score')].map(t => t.textContent)).toEqual(['3/3', '3/3', '2/2', '2/2'])
    fireEvent.click(screen.getByRole('button', { name: 'Play again' }))
    expect(phase()).toBe('approach')
    expect(document.querySelector('.sb-round .sb-value')?.textContent).toBe('01')
    expect(document.querySelector('.sb-score .sb-value')?.textContent).toBe('0')

    playMatch(() => 'correct')
    fireEvent.click(screen.getByRole('button', { name: 'New match' }))
    expect(phase()).toBe('ready')
    const code = document.querySelector('.start-seed .mono')?.textContent
    expect(code).toMatch(/^[A-Z2-9]{6}$/)
    expect(code).not.toBe(SEED)
  })

  it('copies a challenge link and the share text, and reports what happened', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    renderApp()
    start()
    playMatch(() => 'correct')

    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Challenge a friend' })) })
    const link = new URL(String(writeText.mock.calls[0][0]))
    expect(link.searchParams.get('seed')).toBe(SEED)
    expect(link.searchParams.get('mode')).toBe('standard')
    expect(screen.getByText(/Challenge link copied/)).toBeTruthy()

    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Share results' })) })
    const text = String(writeText.mock.calls[1][0])
    expect(text).toContain('VAR Challenge: 10/10 correct')
    expect(text).toContain('Mode: Standard (3 s) · Seed: TEST01')
    expect(text).toContain('seed=TEST01')

    // jsdom has no canvas, so the card cannot render. The UI says so instead of failing silently.
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Download card' })) })
    expect(screen.getByText('This browser could not create the image.')).toBeTruthy()
  })
})

describe('reviews cannot be skipped by accident (C7-05)', () => {
  it('ignores N and Enter while the lines are still drawing', () => {
    renderApp()
    start()
    finishApproach()
    decide(correctAnswer(SEED, 0))
    advance(300)
    fireEvent.keyDown(window, { key: 'n' })
    fireEvent.keyDown(document.body, { key: 'Enter' })
    expect(phase()).toBe('review')
    expect(document.querySelector('.sb-round .sb-value')?.textContent).toBe('01')
  })

  it('ignores Next for a moment after the verdict appears, then accepts it', () => {
    renderApp()
    start()
    finishApproach()
    decide(correctAnswer(SEED, 0))
    advance(800)
    const button = screen.getByRole('button', { name: /next round/i })
    expect(button.getAttribute('aria-disabled')).toBe('true')
    fireEvent.click(button)
    fireEvent.keyDown(window, { key: 'n' })
    expect(phase()).toBe('review')
    advance(400)
    expect(button.getAttribute('aria-disabled')).toBe('false')
    fireEvent.click(button)
    expect(phase()).toBe('approach')
  })

  it('blocks a held Enter key from activating Next', () => {
    renderApp()
    start()
    finishApproach()
    decide(correctAnswer(SEED, 0))
    finishReveal()
    const button = screen.getByRole('button', { name: /next round/i })
    // fireEvent returns false when the handler called preventDefault.
    expect(fireEvent.keyDown(button, { key: 'Enter', repeat: true })).toBe(false)
    expect(fireEvent.keyDown(button, { key: 'Enter' })).toBe(true)
  })
})

describe('no premature VAR information', () => {
  it('shows no verdict, distance or explanation before the call', () => {
    renderApp()
    start()
    for (const step of [600, 1300]) {
      advance(step)
      const text = requiredText('.app')
      expect(text).not.toMatch(/by \d|Level with the line|Correct ·|Incorrect ·|second-last defender, #/)
      expect(document.querySelector('.review, .magnify-toggle')).toBeNull()
      expect(liveRegion()).not.toMatch(/Offside by|Onside by|Level/)
    }
  })
})

describe('stale timers and animation cleanup', () => {
  it('leaves no animation frame or timer running after unmounting mid-approach', () => {
    const { unmount } = renderApp()
    start()
    advance(400)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('never lets a previous round’s reveal or zoom timer act on the next round', () => {
    renderApp()
    start()
    // Reach round 7, a hard round, where the magnified view opens on its own.
    for (let i = 0; i < 6; i++) {
      finishApproach()
      decide(correctAnswer(SEED, i))
      finishReveal()
      next()
    }
    finishApproach()
    decide(correctAnswer(SEED, 6))
    finishReveal()
    // Leave before the automatic zoom (1.3 s) can fire.
    next()
    finishApproach()
    decide(correctAnswer(SEED, 7))
    advance(500)
    // Round 8's verdict must wait for round 8's own reveal.
    expect(document.querySelector('.review')).toBeNull()
    advance(300)
    const toggle = screen.getByRole('button', { name: /magnify/i })
    expect(toggle.getAttribute('aria-pressed')).toBe('false')
    advance(600)
    expect(screen.getByRole('button', { name: /full view/i }).getAttribute('aria-pressed')).toBe('true')
  })

  it('cancels the automatic zoom when the player chooses a view first', () => {
    renderApp()
    start()
    for (let i = 0; i < 6; i++) {
      finishApproach()
      decide(correctAnswer(SEED, i))
      finishReveal()
      next()
    }
    finishApproach()
    decide(correctAnswer(SEED, 6))
    finishReveal()
    fireEvent.click(screen.getByRole('button', { name: /magnify/i }))
    fireEvent.click(screen.getByRole('button', { name: /full view/i }))
    advance(2000)
    expect(screen.getByRole('button', { name: /magnify/i }).getAttribute('aria-pressed')).toBe('false')
  })
})

describe('screen reader announcements', () => {
  it('announces every phase with a distinct message', () => {
    renderApp()
    const messages = [liveRegion()]
    start()
    messages.push(liveRegion())
    finishApproach()
    messages.push(liveRegion())
    decide(correctAnswer(SEED, 0))
    messages.push(liveRegion())
    expect(new Set(messages).size).toBe(4)
    expect(messages[3]).toMatch(/^(Offside by|Onside by|Level).*Correct/)
  })
})
