import { expect, type Page } from '@playwright/test'
import { analyzeScenario } from '../src/game/analysis'
import type { GamePhase, TimingMode } from '../src/game/contracts'
import { generateRound } from '../src/game/generator'

/**
 * The tests know each round's correct answer by running the real engine in
 * Node. The page itself never exposes it before the call.
 */
export function correctAnswer(seed: string, roundIndex: number): 'onside' | 'offside' {
  return analyzeScenario(generateRound(seed, roundIndex).scenario).correctDecision
}

export const flip = (decision: 'onside' | 'offside') => (decision === 'onside' ? 'offside' : 'onside')

export async function openMatch(page: Page, seed: string, mode: TimingMode = 'standard') {
  await page.goto(`./?seed=${seed}&mode=${mode}`)
  await expect(page.getByRole('heading', { name: 'You are the VAR.' })).toBeVisible()
}

export async function expectPhase(page: Page, phase: GamePhase, timeout = 7_000) {
  await expect(page.locator('.app')).toHaveAttribute('data-phase', phase, { timeout })
}

export async function start(page: Page) {
  await page.getByRole('button', { name: /start challenge/i }).click()
}

export function decisionButton(page: Page, decision: 'onside' | 'offside') {
  return page.getByRole('button', { name: new RegExp(`^${decision}`, 'i') })
}

/** Plays one round: waits for the freeze, answers (or lets the clock run out), waits for the verdict. */
export async function playRound(page: Page, answer: 'onside' | 'offside' | 'timeout', how: 'click' | 'tap' | 'key' = 'click') {
  await expectPhase(page, 'decision')
  if (answer !== 'timeout') {
    if (how === 'key') await page.keyboard.press(answer === 'onside' ? 'ArrowLeft' : 'ArrowRight')
    else if (how === 'tap') await decisionButton(page, answer).tap()
    else await decisionButton(page, answer).click()
  }
  await expect(page.locator('.review')).toBeVisible({ timeout: answer === 'timeout' ? 12_000 : 3_000 })
  // Next accepts input a moment after the verdict appears (C7-05).
  await expect(page.locator('[data-next-round]')).toHaveAttribute('aria-disabled', 'false')
}

/** Counts canvas pixels within `tolerance` of an sRGB color. */
export async function countCanvasPixels(page: Page, rgb: [number, number, number], tolerance = 14): Promise<number> {
  return page.locator('canvas').evaluate((canvas, [r, g, b, tol]) => {
    // Fail loudly: a missing canvas must never read as "0 matching pixels".
    if (!(canvas instanceof HTMLCanvasElement)) throw new Error('the pitch is not a canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('no 2d context')
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height)
    let count = 0
    for (let i = 0; i < data.length; i += 4) {
      if (Math.abs(data[i] - r) <= tol && Math.abs(data[i + 1] - g) <= tol && Math.abs(data[i + 2] - b) <= tol) count++
    }
    return count
  }, [...rgb, tolerance] as const)
}
