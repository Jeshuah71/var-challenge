import { expect, test } from '@playwright/test'
import { analyzeScenario } from '../src/game/analysis'
import { TOTAL_ROUNDS } from '../src/game/contracts'
import { generateRound } from '../src/game/generator'
import { fitView, framePlay, orientationFor } from '../src/ui/canvas/framing'
import { describeGap, explainResult } from '../src/ui/selectors'
import { correctAnswer, countCanvasPixels, decisionButton, expectPhase, flip, openMatch, playRound, start } from './helpers'

const VAR_ORANGE: [number, number, number] = [0xfb, 0x92, 0x3c]

test.describe('match flow', () => {
  test('a full ten-round match by keyboard reaches accurate results', async ({ page, isMobile }) => {
    test.skip(isMobile, 'Keyboard play is a desktop path; mobile is covered by the touch test.')
    const seed = 'E2EKEY'
    await openMatch(page, seed)
    await start(page)
    for (let i = 0; i < TOTAL_ROUNDS; i++) {
      await playRound(page, correctAnswer(seed, i), 'key')
      // Every verdict on screen equals the engine's, and the distance comes from marginCm.
      const analysis = analyzeScenario(generateRound(seed, i).scenario)
      await expect(page.locator('.review-word')).toHaveText(analysis.correctDecision === 'offside' ? 'Offside' : 'Onside')
      await expect(page.locator('.review-distance')).toHaveText(describeGap(analysis.marginCm))
      await page.keyboard.press('n')
    }
    await expectPhase(page, 'complete')
    await expect(page.getByRole('heading', { name: 'Elite VAR' })).toBeVisible()
    await expect(page.locator('.results-fact', { hasText: 'Correct' }).first()).toContainText('10 / 10')
    await expect(page.locator('.results-eyebrow')).toContainText(`Seed ${seed}`)
  })

  test('a full ten-round match by touch on a phone: large targets, controls above the fold, no horizontal scroll', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'Touch-specific')
    const seed = 'E2ETAP'
    const viewportHeight = page.viewportSize()?.height
    if (viewportHeight === undefined) throw new Error('no viewport')
    const bottomOf = async (locator: ReturnType<typeof page.locator>) => {
      const box = await locator.boundingBox()
      if (!box) throw new Error('element is not rendered')
      return { height: box.height, bottom: box.y + box.height }
    }
    await openMatch(page, seed)
    await start(page)
    for (let i = 0; i < TOTAL_ROUNDS; i++) {
      await expectPhase(page, 'decision')
      const button = await bottomOf(decisionButton(page, 'onside'))
      expect(button.height).toBeGreaterThanOrEqual(44)
      expect(button.bottom).toBeLessThanOrEqual(viewportHeight)
      await playRound(page, i === 1 ? flip(correctAnswer(seed, i)) : correctAnswer(seed, i), 'tap')
      await expect(page.locator('.review')).toHaveAttribute('data-outcome', i === 1 ? 'incorrect' : 'correct')
      const next = page.getByRole('button', { name: /next round|see results/i })
      expect((await bottomOf(next)).bottom).toBeLessThanOrEqual(viewportHeight)
      await next.tap()
    }
    await expectPhase(page, 'complete')
    await expect(page.getByRole('heading', { name: 'International referee' })).toBeVisible()
    await expect(page.locator('.results-tier-score')).toHaveText(['2/3', '3/3', '2/2', '2/2'])
    for (const name of ['Play again', 'Challenge a friend', 'Share results', 'Download card', 'New match']) {
      expect((await bottomOf(page.getByRole('button', { name }))).height).toBeGreaterThanOrEqual(44)
    }
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(scrollWidth).toBeLessThanOrEqual(390)
  })

  test('a double click on Next advances exactly one round', async ({ page }) => {
    const seed = 'E2EDBL'
    await openMatch(page, seed)
    await start(page)
    await playRound(page, correctAnswer(seed, 0))
    await page.getByRole('button', { name: /next round/i }).dblclick()
    await expect(page.locator('.sb-round .sb-value')).toHaveText('02')
    await expectPhase(page, 'decision')
    await expect(page.locator('.sb-round .sb-value')).toHaveText('02')
  })

  test('Play again replays the seed; New match returns to the start screen', async ({ page }) => {
    const seed = 'E2EAGN'
    await openMatch(page, seed, 'practice')
    await start(page)
    for (let i = 0; i < TOTAL_ROUNDS; i++) {
      await playRound(page, correctAnswer(seed, i))
      await page.getByRole('button', { name: /next round|see results/i }).click()
    }
    await page.getByRole('button', { name: 'Play again' }).click()
    await expect(page.locator('.sb-round .sb-value')).toHaveText('01')
    await expect(page.locator('.sb-score .sb-value')).toHaveText('0')
  })
})

test.describe('timing modes', () => {
  test('standard: an unanswered call times out after 3 seconds', async ({ page }) => {
    await openMatch(page, 'E2ETMO')
    await start(page)
    await expectPhase(page, 'decision')
    await expect(page.locator('.sb-clock-digits')).toHaveText(/^[0-3]\.\ds$/)
    await playRound(page, 'timeout')
    await expect(page.locator('.review')).toHaveAttribute('data-outcome', 'timeout')
    await expect(page.locator('.sb-clock-digits')).toHaveText('0.0s')
  })

  test('relaxed: 10-second clock', async ({ page }) => {
    await openMatch(page, 'E2EREL', 'relaxed')
    await start(page)
    await expectPhase(page, 'decision')
    await page.waitForTimeout(3_500)
    await expectPhase(page, 'decision')
    await expect(page.locator('.sb-clock-digits')).toHaveText(/^[5-6]\.\ds$/)
  })

  test('practice: untimed', async ({ page }) => {
    await openMatch(page, 'E2EPRC', 'practice')
    await start(page)
    await expectPhase(page, 'decision')
    await expect(page.locator('.sb-clock')).toContainText('Untimed')
    await page.waitForTimeout(4_000)
    await expectPhase(page, 'decision')
  })

  test('reduced motion opens each round on the freeze frame and shows the verdict at once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    const seed = 'E2ERDM'
    await openMatch(page, seed)
    await start(page)
    await expectPhase(page, 'decision', 400)
    await decisionButton(page, correctAnswer(seed, 0)).click()
    await expect(page.locator('.review')).toBeVisible({ timeout: 300 })
  })
})

test.describe('the VAR reveal', () => {
  test('nothing on the canvas or the page hints at the line before the call', async ({ page }) => {
    const seed = 'E2EVAR'
    await openMatch(page, seed)
    await start(page)
    await page.waitForTimeout(500)
    expect(await countCanvasPixels(page, VAR_ORANGE)).toBe(0)
    await expectPhase(page, 'decision')
    expect(await countCanvasPixels(page, VAR_ORANGE)).toBe(0)
    await expect(page.locator('.review, .magnify-toggle')).toHaveCount(0)
    await expect(page.getByText(/by \d+(\.\d+)? (cm|m)\b/)).toHaveCount(0)

    await decisionButton(page, correctAnswer(seed, 0)).click()
    await expect(page.locator('.review')).toBeVisible()
    expect(await countCanvasPixels(page, VAR_ORANGE)).toBeGreaterThan(50)
  })

  test('the magnified view marks the measured centers and states the distance', async ({ page }) => {
    const seed = 'E2EMAG'
    await openMatch(page, seed)
    await start(page)
    await playRound(page, correctAnswer(seed, 0))
    const before = await countCanvasPixels(page, VAR_ORANGE)
    await page.getByRole('button', { name: /magnify/i }).click()
    await expect(page.getByRole('button', { name: /full view/i })).toHaveAttribute('aria-pressed', 'true')
    await page.waitForTimeout(500)
    // The magnified overlay draws its own thin orange line through every strip.
    const after = await countCanvasPixels(page, VAR_ORANGE)
    expect(after).toBeGreaterThan(0)
    expect(after).not.toBe(before)
    await expect(page.locator('canvas')).toHaveAttribute('aria-label', /Crosshairs mark the measured centers/)
  })

  test('the same seed reproduces the same calls in a new session', async ({ browser }) => {
    const seed = 'E2ESAM'
    const explanations: string[] = []
    for (let run = 0; run < 2; run++) {
      const context = await browser.newContext()
      const page = await context.newPage()
      await openMatch(page, seed)
      await start(page)
      await playRound(page, correctAnswer(seed, 0))
      const explanation = await page.locator('.review-explanation').textContent()
      if (explanation === null) throw new Error('the review has no explanation')
      explanations.push(explanation)
      await context.close()
    }
    const analysis = analyzeScenario(generateRound(seed, 0).scenario)
    const expected = explainResult({ roundIndex: 0, difficulty: 'easy', answer: analysis.correctDecision, correct: true, reactionMs: 0, points: 0, analysis }, 9)
    expect(explanations).toEqual([expected, expected])
  })
})

test.describe('pitch rendering', () => {
  test('the pitch is drawn sharp, with white markings on green turf', async ({ page }) => {
    await openMatch(page, 'E2EPCH')
    await start(page)
    await expectPhase(page, 'decision')
    const probe = await page.locator('canvas').evaluate(canvas => {
      if (!(canvas instanceof HTMLCanvasElement)) throw new Error('the pitch is not a canvas')
      return { cssW: canvas.clientWidth, cssH: canvas.clientHeight, w: canvas.width, h: canvas.height, dpr: devicePixelRatio }
    })
    // High-DPI: the backing store matches CSS size × devicePixelRatio.
    expect(probe.w).toBe(Math.round(probe.cssW * probe.dpr))
    expect(probe.h).toBe(Math.round(probe.cssH * probe.dpr))

    // The same camera the app uses: full pitch on desktop, the attacking half on a phone.
    const orientation = orientationFor(probe.cssW, probe.cssH)
    expect(orientation).toBe(probe.cssW < 640 ? 'portrait' : 'landscape')
    const view = fitView(framePlay(generateRound('E2EPCH', 0), orientation), probe.cssW, probe.cssH)
    const toDevice = (worldX: number, worldY: number) => [
      Math.round((worldX * view.scale + view.tx) * probe.dpr),
      Math.round((worldY * view.scale + view.ty) * probe.dpr),
    ]
    const sample = (points: number[][], window: number) => page.locator('canvas').evaluate((canvas, [pts, size]) => {
      if (!(canvas instanceof HTMLCanvasElement)) throw new Error('the pitch is not a canvas')
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('no 2d context')
      // Thin lines are anti-aliased across ~2 device pixels, so take the
      // brightest pixel in a small window around each probe point.
      const half = Math.floor(size / 2)
      return pts.map(([x, y]) => {
        const data = ctx.getImageData(x - half, y - half, size, size).data
        let best = [data[0], data[1], data[2]]
        for (let i = 0; i < data.length; i += 4) {
          if (data[i] + data[i + 1] + data[i + 2] > best[0] + best[1] + best[2]) best = [data[i], data[i + 1], data[i + 2]]
        }
        return best
      })
    }, [points, window] as const)
    const [centerSpot, halfway] = await sample([toDevice(525, 340), toDevice(525, 30)], 5)
    // Turf below the lowest player lane and away from any marking.
    const [turf] = await sample([toDevice(700, 650)], 1)
    for (const marking of [centerSpot, halfway]) expect(Math.min(marking[0], marking[1], marking[2])).toBeGreaterThan(200)
    expect(turf[1]).toBeGreaterThan(turf[0] + 40)
    expect(turf[1]).toBeGreaterThan(turf[2] + 40)
  })
})

test.describe('sharing', () => {
  test('challenge link, share text and the downloadable card', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    // Force the clipboard path: a native share sheet cannot be driven by a test.
    await page.addInitScript(() => Object.defineProperty(navigator, 'share', { value: undefined }))
    const seed = 'E2ESHR'
    await openMatch(page, seed, 'practice')
    await start(page)
    for (let i = 0; i < TOTAL_ROUNDS; i++) {
      await playRound(page, i === 3 ? flip(correctAnswer(seed, i)) : correctAnswer(seed, i))
      await page.getByRole('button', { name: /next round|see results/i }).click()
    }
    await page.getByRole('button', { name: 'Challenge a friend' }).click()
    await expect(page.getByText(/Challenge link copied/)).toBeVisible()
    const link = new URL(await page.evaluate(() => navigator.clipboard.readText()))
    expect(link.pathname).toBe('/var-challenge/')
    expect(link.searchParams.get('seed')).toBe(seed)
    expect(link.searchParams.get('mode')).toBe('practice')

    await page.getByRole('button', { name: 'Share results' }).click()
    await expect(page.getByText('Results copied to the clipboard.')).toBeVisible()
    const text = await page.evaluate(() => navigator.clipboard.readText())
    expect(text).toContain('VAR Challenge: 9/10 correct')
    expect(text).toContain(`Mode: Practice (Untimed) · Seed: ${seed}`)

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Download card' }).click(),
    ])
    expect(download.suggestedFilename()).toBe(`var-challenge-${seed}.png`)

    // The challenge link opens the same match, ready to play.
    await page.goto(link.toString())
    await expect(page.locator('.start-seed .mono')).toHaveText(seed)
    await expect(page.getByRole('radio', { name: /practice/i })).toBeChecked()
  })
})
