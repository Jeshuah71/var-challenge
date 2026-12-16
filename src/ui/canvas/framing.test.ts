import { describe, expect, it } from 'vitest'
import { HALFWAY_LINE } from '../../engine/offside'
import { TOTAL_ROUNDS } from '../../game/contracts'
import { generateRound } from '../../game/generator'
import {
  MIN_RESOLVABLE_PX,
  PLAYER_PAD_M,
  attackingHalfRect,
  expandToInclude,
  fitView,
  frameIdle,
  framePlay,
  framedPositions,
  layoutReview,
  projectToBand,
  fullPitchRect,
  orientationFor,
  projectToView,
  type FieldRect,
} from './framing'
import { analyzeScenario } from '../../game/analysis'
import type { RoundSetup } from '../../game/contracts'
import { minimumSeparationWorld, playerMarkerScale } from './markers'

const isTight = (round: RoundSetup) => round.difficulty === 'hard' || round.difficulty === 'expert'

// Drawn marker radius in world px (drawPlayer.ts PLAYER_RADIUS = 16, plus its 2.5 px outline).
const MARKER_RADIUS_WORLD_PX = 16 + 2.5

const contains = (rect: FieldRect, x: number, y: number) =>
  x >= rect.minX && x <= rect.maxX && y >= rect.minY && y <= rect.maxY

function everyRound(seeds: number) {
  const rounds = []
  for (let s = 0; s < seeds; s++) {
    for (let i = 0; i < TOTAL_ROUNDS; i++) rounds.push(generateRound(`FRAME${s}`, i))
  }
  return rounds
}

describe('orientationFor', () => {
  it('treats the wide box as landscape and the tall box as portrait', () => {
    expect(orientationFor(1100, 730)).toBe('landscape')
    expect(orientationFor(390, 443)).toBe('portrait')
  })

  it('falls back to landscape before layout has a size', () => {
    expect(orientationFor(0, 0)).toBe('landscape')
  })
})

describe('framePlay', () => {
  const rounds = everyRound(200)

  it('shows the full pitch in landscape for easy and medium rounds', () => {
    for (const round of rounds.filter(r => !isTight(r))) expect(framePlay(round, 'landscape')).toEqual(fullPitchRect())
  })

  it('tightens hard and expert rounds but keeps every player, run start and the ball in frame', () => {
    for (const round of rounds.filter(isTight)) {
      for (const orientation of ['landscape', 'portrait'] as const) {
        const frame = framePlay(round, orientation)
        const full = fullPitchRect()
        expect(frame.maxX - frame.minX).toBeLessThan(full.maxX - full.minX)
        for (const { x, y } of framedPositions(round)) expect(contains(frame, x, y)).toBe(true)
      }
    }
  })

  it('keeps the halfway line in frame whenever it sets the offside line', () => {
    for (const round of rounds) {
      if (analyzeScenario(round.scenario).reference !== 'halfway-line') continue
      for (const orientation of ['landscape', 'portrait'] as const) {
        const frame = framePlay(round, orientation)
        expect(frame.minX).toBeLessThanOrEqual(HALFWAY_LINE)
        expect(frame.maxX).toBeGreaterThanOrEqual(HALFWAY_LINE)
      }
    }
  })

  it('keeps the halfway line and every framed player in the easy/medium portrait view, with the 4 m pad', () => {
    for (const round of rounds.filter(r => !isTight(r))) {
      const frame = framePlay(round, 'portrait')
      expect(frame.minX).toBeLessThanOrEqual(HALFWAY_LINE)

      const positions = [
        round.scenario.attacker.position,
        round.scenario.ball.position,
        round.passer.position,
        ...round.supportingAttackers.map(p => p.position),
        ...round.scenario.defenders.map(p => p.position),
      ]
      for (const { x, y } of positions) {
        expect(contains(frame, x - PLAYER_PAD_M, y - PLAYER_PAD_M)).toBe(true)
        expect(contains(frame, x + PLAYER_PAD_M, y + PLAYER_PAD_M)).toBe(true)
      }
    }
  })

  it('never shrinks an easy/medium portrait view below the attacking half', () => {
    const half = attackingHalfRect()
    for (const round of rounds.filter(r => !isTight(r))) {
      const frame = framePlay(round, 'portrait')
      expect(frame.minX).toBeLessThanOrEqual(half.minX)
      expect(frame.maxX).toBeGreaterThanOrEqual(half.maxX)
    }
  })

  it('depends only on positions, so identical rounds frame identically', () => {
    const round = generateRound('SAME01', 7)
    expect(framePlay(round, 'portrait')).toEqual(framePlay(structuredClone(round), 'portrait'))
  })
})

describe('frameIdle', () => {
  it('matches the play frames used before a round exists', () => {
    expect(frameIdle('landscape')).toEqual(fullPitchRect())
    expect(frameIdle('portrait')).toEqual(attackingHalfRect())
  })
})

describe('expandToInclude', () => {
  it('returns the original rect when every point already fits', () => {
    const rect = { minX: 0, minY: 0, maxX: 10, maxY: 10 }
    expect(expandToInclude(rect, [{ x: 5, y: 5 }], 1)).toEqual(rect)
  })

  it('grows each side independently', () => {
    const rect = { minX: 0, minY: 0, maxX: 10, maxY: 10 }
    expect(expandToInclude(rect, [{ x: -2, y: 12 }], 1)).toEqual({ minX: -3, minY: 0, maxX: 10, maxY: 13 })
  })
})

describe('fitView', () => {
  it('maps the full pitch exactly onto a canvas with the same aspect ratio', () => {
    const rect = { minX: 0, minY: 0, maxX: 105, maxY: 68 }
    expect(fitView(rect, 1050, 680)).toEqual({ scale: 1, tx: 0, ty: 0 })
  })

  it('scales uniformly and centers the rect on the spare axis', () => {
    const rect = { minX: 0, minY: 0, maxX: 105, maxY: 68 }
    const view = fitView(rect, 525, 600)
    expect(view.scale).toBeCloseTo(0.5)
    expect(view.tx).toBeCloseTo(0)
    expect(view.ty).toBeCloseTo((600 - 340) / 2)
  })

  it('accounts for a rect that does not start at the origin', () => {
    const view = fitView({ minX: 50, minY: 0, maxX: 100, maxY: 68 }, 500, 680)
    const corner = projectToView(view, { x: 50, y: 0 })
    expect(corner.x).toBeCloseTo(0)
    expect(corner.y).toBeCloseTo(0)
  })

  it('returns an identity view for an empty viewport instead of dividing by zero', () => {
    expect(fitView(fullPitchRect(), 0, 0)).toEqual({ scale: 1, tx: 0, ty: 0 })
  })

  it('never clips an enlarged player marker on the smallest supported phone or a laptop', () => {
    // 360 px wide at the portrait aspect ratio used by the stylesheet (4:5),
    // a short phone with browser toolbars, and the 1280 px desktop stage.
    const viewports = [
      { width: 360, height: 450, orientation: 'portrait' as const },
      { width: 390, height: 300, orientation: 'portrait' as const },
      { width: 760, height: 504, orientation: 'landscape' as const },
    ]
    for (const round of everyRound(100)) for (const { width, height, orientation } of viewports) {
      const view = fitView(framePlay(round, orientation), width, height)
      const scale = playerMarkerScale(view.scale, minimumSeparationWorld(round))
      const radius = MARKER_RADIUS_WORLD_PX * scale * view.scale
      const players = [
        round.scenario.attacker,
        round.passer,
        ...round.supportingAttackers,
        ...round.scenario.defenders,
      ]
      for (const player of players) {
        const { x, y } = projectToView(view, player.position)
        expect(x - radius).toBeGreaterThanOrEqual(0)
        expect(y - radius).toBeGreaterThanOrEqual(0)
        expect(x + radius).toBeLessThanOrEqual(width)
        expect(y + radius).toBeLessThanOrEqual(height)
      }
    }
  })
})

describe('layoutReview', () => {
  const rounds = everyRound(100)

  it('draws the gap to scale and keeps both measured points inside their bands', () => {
    for (const round of rounds) {
      const analysis = analyzeScenario(round.scenario)
      const receiver = round.scenario.attacker.position
      for (const [width, height] of [[874, 580], [390, 450]]) {
        const layout = layoutReview(analysis, receiver, width, height)
        expect(layout.marginPx).toBeCloseTo((Math.abs(analysis.marginCm) / 100) * layout.pxPerMeter)
        expect(layout.bands.length).toBeGreaterThanOrEqual(1)
        expect(layout.bands.length).toBeLessThanOrEqual(2)

        for (const point of [receiver, analysis.referencePosition]) {
          const band = layout.bands.find(b => point.y >= b.rect.minY && point.y <= b.rect.maxY)
          expect(band).toBeDefined()
          if (!band) continue
          const { x, y } = projectToBand(layout, band, point)
          expect(x).toBeGreaterThan(0)
          expect(x).toBeLessThan(width)
          expect(y).toBeGreaterThanOrEqual(band.top)
          expect(y).toBeLessThanOrEqual(band.top + band.height)
        }
      }
    }
  })

  it('uses the same x-mapping in every band, so the lines stay straight', () => {
    const round = rounds.find(r => {
      const a = analyzeScenario(r.scenario)
      return Math.abs(a.referencePosition.y - r.scenario.attacker.position.y) > 30
    })
    expect(round).toBeDefined()
    if (!round) return
    const analysis = analyzeScenario(round.scenario)
    const layout = layoutReview(analysis, round.scenario.attacker.position, 874, 580)
    expect(layout.bands).toHaveLength(2)
    const line = { x: analysis.offsideLineX, y: 0 }
    const [top, bottom] = layout.bands
    expect(projectToBand(layout, top, line).x).toBeCloseTo(projectToBand(layout, bottom, line).x)
  })

  it('flags gaps too narrow to draw honestly, but never a level position', () => {
    const base = analyzeScenario(generateRound('LEVEL1', 9).scenario)
    const tiny = { ...base, marginCm: 1, attackerX: base.offsideLineX + 0.01 }
    const narrow = layoutReview(tiny, { x: tiny.attackerX, y: 30 }, 360, 450)
    expect(narrow.marginPx).toBeLessThan(MIN_RESOLVABLE_PX)
    expect(narrow.resolvable).toBe(false)
    const level = { ...base, marginCm: 0, attackerX: base.offsideLineX }
    expect(layoutReview(level, { x: level.attackerX, y: 30 }, 360, 450).resolvable).toBe(true)
  })
})
