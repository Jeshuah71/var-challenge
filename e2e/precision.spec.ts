import { expect, test, type Page } from '@playwright/test'
import { analyzeScenario } from '../src/game/analysis'
import { generateRound } from '../src/game/generator'
import { layoutPrecision, precisionInput } from '../src/ui/canvas/precision'
import { correctAnswer, countCanvasPixels, decisionButton, expectPhase, openMatch, start } from './helpers'

/**
 * C7-01 regression: seed TEST735 in practice mode.
 *   Round 9  — offside by 1 cm (the halfway line sets the line).
 *   Round 10 — exactly level with the second-last defender.
 * The precision strip must show both gaps to scale (≥ 3 CSS px per cm)
 * before the call, without any VAR color.
 */
const SEED = 'TEST735'
const VAR_ORANGE: [number, number, number] = [0xfb, 0x92, 0x3c]

async function reachRound(page: Page, roundIndex: number) {
  for (let i = 0; i < roundIndex; i++) {
    await expectPhase(page, 'decision')
    await decisionButton(page, correctAnswer(SEED, i)).click()
    await page.getByRole('button', { name: /next round/i }).click()
  }
  await expectPhase(page, 'decision')
}

/** The brightest pixel in a 3-px-wide column at CSS (x, y): ticks are anti-aliased. */
async function tickBrightness(page: Page, cssX: number, cssY: number): Promise<number> {
  return page.locator('canvas').evaluate((canvas, [x, y]) => {
    if (!(canvas instanceof HTMLCanvasElement)) throw new Error('no canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('no 2d context')
    const dpr = canvas.width / canvas.clientWidth
    const data = ctx.getImageData(Math.round(x * dpr) - 1, Math.round(y * dpr), 3, 1).data
    let best = 0
    for (let i = 0; i < data.length; i += 4) best = Math.max(best, Math.min(data[i], data[i + 1], data[i + 2]))
    return best
  }, [cssX, cssY] as const)
}

async function stripGeometry(page: Page, roundIndex: number) {
  const size = await page.locator('canvas').evaluate(c => ({ w: c.clientWidth, h: c.clientHeight }))
  const round = generateRound(SEED, roundIndex)
  const layout = layoutPrecision(precisionInput(round), size.w, size.h)
  const analysis = analyzeScenario(round.scenario)
  const receiver = layout.items.find(i => i.kind === 'receiver')
  const reference = analysis.reference === 'halfway-line'
    ? layout.items.find(i => i.kind === 'halfway')
    : layout.items.find(i => i.label === `#${analysis.secondLastDefenderId}`)
  if (receiver?.screenX == null || reference?.screenX == null) throw new Error('both points must be inside the window')
  return { layout, analysis, receiverX: receiver.screenX, referenceX: reference.screenX, referenceLane: reference.lane }
}

for (const [roundIndex, expected] of [[8, { marginCm: 1, reference: 'halfway-line' }], [9, { marginCm: 0, reference: 'second-last-defender' }]] as const) {
  test(`TEST735 round ${roundIndex + 1}: the precision strip resolves a ${expected.marginCm} cm margin before the call`, async ({ page }, info) => {
    test.setTimeout(90_000)
    await openMatch(page, SEED, 'practice')
    await start(page)
    await reachRound(page, roundIndex)

    const { layout, analysis, receiverX, referenceX, referenceLane } = await stripGeometry(page, roundIndex)
    expect(analysis).toMatchObject(expected)
    expect(layout.pxPerCm).toBeGreaterThanOrEqual(3)
    // The on-screen gap is exactly the margin at the shared scale.
    expect(receiverX - referenceX).toBeCloseTo(expected.marginCm * layout.pxPerCm, 6)
    if (expected.marginCm > 0) expect(receiverX - referenceX).toBeGreaterThanOrEqual(3)

    // Real pixels: a bright tick at both computed columns, near the top of each lane.
    expect(await tickBrightness(page, receiverX, layout.lanes.receiver.top + 3)).toBeGreaterThan(200)
    expect(await tickBrightness(page, referenceX, layout.lanes[referenceLane].top + 3)).toBeGreaterThan(200)

    // Nothing reveals the answer: no VAR line color anywhere, no verdict text.
    expect(await countCanvasPixels(page, VAR_ORANGE)).toBe(0)
    await expect(page.locator('canvas')).toHaveAttribute('aria-label', /precision strip/i)
    await expect(page.locator('.review')).toHaveCount(0)
    await page.screenshot({ path: info.outputPath(`TEST735-round${roundIndex + 1}-decision.png`) })
  })
}
