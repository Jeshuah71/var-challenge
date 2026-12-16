import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { test, type Page } from '@playwright/test'
import { TOTAL_ROUNDS } from '../src/game/contracts'
import { correctAnswer, decisionButton, expectPhase, flip, openMatch, start } from './helpers'

/**
 * The visual tour: every state of a match at four screen sizes, captured from
 * the production build. Run with `npm run screenshots`.
 *
 *   SCREENSHOT_DIR  where the full set goes (default: test-results/screenshots)
 *   README_SHOTS=1  also refresh the README images in docs/screenshots
 */
const SEED = 'LINES7'
const OUT = process.env.SCREENSHOT_DIR ?? join('test-results', 'screenshots')
const README_DIR = join('docs', 'screenshots')
const SIZES = [
  { width: 1440, height: 900, dpr: 2 },
  { width: 1280, height: 800, dpr: 2 },
  { width: 390, height: 844, dpr: 3 },
  { width: 360, height: 800, dpr: 3 },
]
const README = new Set(['1440x900-03-decision', '1440x900-07-magnified', '1440x900-08-results', '390x844-03-decision', '390x844-04-review-correct', '1440x900-01-ready'])

test.describe.configure({ mode: 'parallel' })

for (const { width, height, dpr } of SIZES) {
  test(`tour at ${width}×${height}`, async ({ browser }) => {
    test.setTimeout(120_000)
    mkdirSync(OUT, { recursive: true })
    const mobile = width < 640
    const context = await browser.newContext({
      viewport: { width, height }, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile,
      permissions: ['clipboard-read', 'clipboard-write'],
    })
    const page = await context.newPage()
    await page.addInitScript(() => Object.defineProperty(navigator, 'share', { value: undefined }))
    const tag = `${width}x${height}`
    const shot = async (name: string, fullPage = false) => {
      const file = `${tag}-${name}`
      await page.screenshot({ path: join(OUT, `${file}.png`), fullPage })
      if (process.env.README_SHOTS && README.has(file)) {
        mkdirSync(README_DIR, { recursive: true })
        await page.screenshot({ path: join(README_DIR, `${file}.png`), fullPage })
      }
    }
    const next = (p: Page) => p.getByRole('button', { name: /next round|see results/i }).click()

    await openMatch(page, SEED)
    await page.waitForTimeout(300)
    await shot('01-ready')

    await start(page)
    await page.waitForTimeout(700)
    await shot('02-approach')
    await expectPhase(page, 'decision')
    await page.waitForTimeout(350)
    await shot('03-decision')

    // Round 1: correct. Round 2: incorrect. Round 3: let the clock run out.
    await decisionButton(page, correctAnswer(SEED, 0)).click()
    await page.locator('.review').waitFor()
    await page.waitForTimeout(250)
    await shot('04-review-correct')
    await next(page)

    await expectPhase(page, 'decision')
    await decisionButton(page, flip(correctAnswer(SEED, 1))).click()
    await page.locator('.review').waitFor()
    await page.waitForTimeout(250)
    await shot('05-review-incorrect')
    await next(page)

    await expectPhase(page, 'decision')
    await page.locator('.review').waitFor({ timeout: 6_000 })
    await page.waitForTimeout(250)
    await shot('06-review-timeout')
    await next(page)

    for (let i = 3; i < TOTAL_ROUNDS; i++) {
      await expectPhase(page, 'decision')
      await decisionButton(page, correctAnswer(SEED, i)).click()
      await page.locator('.review').waitFor()
      // Round 9 is an expert call: the magnified view opens on its own.
      if (i === 8) {
        await page.getByRole('button', { name: /full view/i }).waitFor()
        await page.waitForTimeout(450)
        await shot('07-magnified')
      }
      await next(page)
    }

    await expectPhase(page, 'complete')
    await page.waitForTimeout(350)
    await shot('08-results', mobile)
    await page.getByRole('button', { name: 'Challenge a friend' }).click()
    await page.getByText(/Challenge link copied/).waitFor()
    await page.getByRole('button', { name: 'Challenge a friend' }).scrollIntoViewIfNeeded()
    await shot('09-sharing')
    await context.close()
  })
}

/**
 * C7-01 evidence: TEST735 in practice mode, rounds 9 (offside by 1 cm) and
 * 10 (exactly level), at the decision, before any answer.
 */
for (const { width, height, dpr } of SIZES) {
  test(`precision strip at ${width}×${height}`, async ({ browser }) => {
    test.setTimeout(120_000)
    mkdirSync(OUT, { recursive: true })
    const mobile = width < 640
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile })
    const page = await context.newPage()
    await openMatch(page, 'TEST735', 'practice')
    await start(page)
    for (let i = 0; i < TOTAL_ROUNDS; i++) {
      await expectPhase(page, 'decision')
      if (i === 8 || i === 9) {
        await page.waitForTimeout(200)
        await page.screenshot({ path: join(OUT, `${width}x${height}-precision-round${i + 1}.png`) })
        if (i === 9) break
      }
      await decisionButton(page, correctAnswer('TEST735', i)).click()
      await page.getByRole('button', { name: /next round/i }).click()
    }
    await context.close()
  })
}
