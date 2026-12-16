import { describe, expect, it } from 'vitest'
import { HALFWAY_LINE } from '../../engine/offside'
import { analyzeScenario } from '../../game/analysis'
import type { RoundAnalysis, RoundSetup } from '../../game/contracts'
import { generateRound } from '../../game/generator'
import { PRECISION_MIN_PX_PER_CM, layoutPrecision, precisionInput, usesPrecision, type PrecisionLayout } from './precision'

const WIDTHS = [360, 390, 711, 874] as const

/** Screen x of whatever set the offside line: a defender, the ball or the halfway marker. */
function referenceScreenX(layout: PrecisionLayout, analysis: RoundAnalysis): number | null {
  const item = analysis.reference === 'second-last-defender'
    ? layout.items.find(i => i.label === `#${analysis.secondLastDefenderId}`)
    : layout.items.find(i => i.kind === (analysis.reference === 'ball' ? 'ball' : 'halfway'))
  return item?.screenX ?? null
}
const receiverScreenX = (layout: PrecisionLayout) => layout.items.find(i => i.kind === 'receiver')?.screenX ?? null

describe('usesPrecision', () => {
  it('appears for hard and expert rounds only, decided by tier alone', () => {
    expect([0, 3, 6, 9].map(i => usesPrecision(generateRound('TIER01', i)))).toEqual([false, false, true, true])
  })
})

describe('layoutPrecision: scale and shared mapping', () => {
  it('gives at least 3 CSS px per centimeter at every supported width', () => {
    for (const width of WIDTHS) {
      const layout = layoutPrecision(precisionInput(generateRound('SCALE1', 8)), width, 500)
      expect(layout.pxPerCm).toBeGreaterThanOrEqual(PRECISION_MIN_PX_PER_CM)
    }
  })

  it('TEST735 round 9: offside by 1 cm against the halfway line shows as ≥ 3 px', () => {
    const round = generateRound('TEST735', 8)
    const analysis = analyzeScenario(round.scenario)
    expect(analysis).toMatchObject({ marginCm: 1, correctDecision: 'offside', reference: 'halfway-line' })
    for (const width of WIDTHS) {
      const layout = layoutPrecision(precisionInput(round), width, 500)
      const receiver = receiverScreenX(layout)
      const halfway = referenceScreenX(layout, analysis)
      if (receiver === null || halfway === null) throw new Error('both points must be on screen')
      expect(receiver - halfway).toBeCloseTo(1 * layout.pxPerCm, 6)
      expect(receiver - halfway).toBeGreaterThanOrEqual(3)
    }
  })

  it('TEST735 round 10: exactly level with the defender draws the two centers on the same x', () => {
    const round = generateRound('TEST735', 9)
    const analysis = analyzeScenario(round.scenario)
    expect(analysis).toMatchObject({ marginCm: 0, correctDecision: 'onside', reference: 'second-last-defender' })
    for (const width of WIDTHS) {
      const layout = layoutPrecision(precisionInput(round), width, 500)
      const receiver = receiverScreenX(layout)
      const defender = referenceScreenX(layout, analysis)
      if (receiver === null || defender === null) throw new Error('both points must be on screen')
      expect(receiver - defender).toBeCloseTo(0, 6)
    }
  })

  it('draws every margin to scale for each reference type and sign, wherever both points are in the window', () => {
    // Find hard/expert rounds for all nine (reference × sign) combinations.
    const found = new Map<string, RoundSetup>()
    for (let s = 0; s < 3000 && found.size < 9; s++) for (const i of [6, 7, 8, 9]) {
      const round = generateRound(`COMBO${s}`, i)
      const a = analyzeScenario(round.scenario)
      const key = `${a.reference}:${Math.sign(a.marginCm)}`
      if (!found.has(key)) found.set(key, round)
    }
    expect([...found.keys()].sort()).toEqual([
      'ball:-1', 'ball:0', 'ball:1',
      'halfway-line:-1', 'halfway-line:0', 'halfway-line:1',
      'second-last-defender:-1', 'second-last-defender:0', 'second-last-defender:1',
    ])
    for (const round of found.values()) {
      const analysis = analyzeScenario(round.scenario)
      const layout = layoutPrecision(precisionInput(round), 874, 500)
      const receiver = receiverScreenX(layout)
      const reference = referenceScreenX(layout, analysis)
      expect(receiver).not.toBeNull()
      if (receiver === null) continue
      if (reference === null) {
        // Off-screen only when the gap is wider than half the window.
        expect(Math.abs(analysis.marginCm) * layout.pxPerCm).toBeGreaterThan((layout.plotRight - layout.plotLeft) / 2 - 1)
        continue
      }
      expect(receiver - reference).toBeCloseTo(analysis.marginCm * layout.pxPerCm, 6)
    }
  })

  it('keeps every expert margin inside the window, even on a 360 px phone', () => {
    for (let s = 0; s < 400; s++) for (const i of [8, 9]) {
      const round = generateRound(`WIN${s}`, i)
      const analysis = analyzeScenario(round.scenario)
      const layout = layoutPrecision(precisionInput(round), 360, 500)
      expect(referenceScreenX(layout, analysis)).not.toBeNull()
    }
  })
})

describe('layoutPrecision: fairness', () => {
  const rounds = Array.from({ length: 300 }, (_, s) => [generateRound(`FAIR${s}`, 6), generateRound(`FAIR${s}`, 9)]).flat()

  it('draws every outfield defender the same way, and shows the goalkeeper as on the pitch', () => {
    for (const round of rounds) {
      const layout = layoutPrecision(precisionInput(round), 874, 500)
      const defenders = layout.items.filter(i => i.lane === 'defenders')
      expect(defenders).toHaveLength(round.scenario.defenders.length)
      for (const item of defenders) {
        const player = round.scenario.defenders.find(d => `#${d.id}` === item.label)
        expect(item.kind).toBe(player?.isGoalkeeper ? 'goalkeeper' : 'defender')
      }
    }
  })

  it('labels items by name only: no distances, no verdict words', () => {
    for (const round of rounds) {
      for (const item of layoutPrecision(precisionInput(round), 390, 500).items) {
        expect(item.label).toMatch(/^(#\d+|Ball|Halfway)$/)
      }
    }
  })

  it('always shows the halfway line and the ball, on screen or as an edge indicator', () => {
    for (const round of rounds) {
      const layout = layoutPrecision(precisionInput(round), 360, 500)
      const halfway = layout.items.find(i => i.kind === 'halfway')
      const ball = layout.items.find(i => i.kind === 'ball')
      for (const item of [halfway, ball]) {
        expect(item).toBeDefined()
        expect(item?.screenX !== null || item?.side !== null).toBe(true)
      }
      expect(halfway?.x).toBe(HALFWAY_LINE)
    }
  })

  it('is centered on the receiver and is the same for any two rounds with the same positions', () => {
    const round = generateRound('SAMEPOS', 9)
    const a = layoutPrecision(precisionInput(round), 711, 500)
    const b = layoutPrecision(precisionInput(structuredClone(round)), 711, 500)
    expect(a).toEqual(b)
    expect(receiverScreenX(a)).toBeCloseTo((a.plotLeft + a.plotRight) / 2, 6)
  })

  it('places grid lines on absolute 10 cm positions, independent of the defenders', () => {
    const round = generateRound('GRID01', 8)
    const layout = layoutPrecision(precisionInput(round), 874, 500)
    const moved = layoutPrecision({ ...precisionInput(round), defenders: [] }, 874, 500)
    expect(layout.gridX).toEqual(moved.gridX)
    const spacing = layout.gridX[1] - layout.gridX[0]
    expect(spacing).toBeCloseTo(10 * layout.pxPerCm, 6)
  })
})
