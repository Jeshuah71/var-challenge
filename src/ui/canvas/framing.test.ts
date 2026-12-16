import { describe, expect, it } from 'vitest'
import { HALFWAY_LINE } from '../../engine/offside'
import { TOTAL_ROUNDS } from '../../game/contracts'
import { generateRound } from '../../game/generator'
import {
  PLAYER_PAD_M,
  attackingHalfRect,
  expandToInclude,
  fitView,
  frameIdle,
  framePlay,
  fullPitchRect,
  orientationFor,
  projectToView,
  type FieldRect,
} from './framing'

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

  it('shows the full pitch in landscape for every round', () => {
    for (const round of rounds) expect(framePlay(round, 'landscape')).toEqual(fullPitchRect())
  })

  it('keeps the halfway line and every framed player in the portrait view, with the 4 m pad', () => {
    for (const round of rounds) {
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

  it('never shrinks below the attacking half', () => {
    const half = attackingHalfRect()
    for (const round of rounds) {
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

  it('never clips a player marker on the smallest supported phone', () => {
    // 360 px wide at the portrait aspect ratio used by the stylesheet (0.88).
    const width = 360
    const height = width / 0.88
    for (const round of everyRound(100)) {
      const view = fitView(framePlay(round, 'portrait'), width, height)
      const radius = MARKER_RADIUS_WORLD_PX * view.scale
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
