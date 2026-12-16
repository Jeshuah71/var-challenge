import { describe, expect, it } from 'vitest'
import { TOTAL_ROUNDS } from '../../game/contracts'
import { generateRound } from '../../game/generator'
import { approachPose } from './timeline'
import { BALL_RADIUS_WORLD, PLAYER_RADIUS_WORLD, TARGET_RADIUS_CSS, ballScale, minimumSeparationWorld, playerMarkerScale } from './markers'

const rounds = Array.from({ length: 150 }, (_, s) =>
  Array.from({ length: TOTAL_ROUNDS }, (_, i) => generateRound(`MARK${s}`, i))).flat()

describe('minimumSeparationWorld', () => {
  it('matches the closest gap found by sampling the eased approach', () => {
    for (const round of rounds.slice(0, 120)) {
      let sampled = Infinity
      for (let f = 0; f <= 200; f++) {
        const { players } = approachPose(round, f / 200)
        for (let i = 0; i < players.length; i++) for (let j = i + 1; j < players.length; j++) {
          const a = players[i].position, b = players[j].position
          sampled = Math.min(sampled, Math.hypot(a.x - b.x, a.y - b.y) * 10)
        }
      }
      // Sampling can only miss the true minimum, never undercut it.
      expect(minimumSeparationWorld(round)).toBeLessThanOrEqual(sampled + 1e-9)
      expect(sampled - minimumSeparationWorld(round)).toBeLessThan(0.5)
    }
  })
})

describe('playerMarkerScale', () => {
  it('never shrinks a marker and never lets enlarged markers touch', () => {
    for (const round of rounds) for (const viewScale of [0.4, 0.62, 0.7, 0.85, 1.4]) {
      const separation = minimumSeparationWorld(round)
      const scale = playerMarkerScale(viewScale, separation)
      expect(scale).toBeGreaterThanOrEqual(1)
      if (scale > 1) expect(2 * PLAYER_RADIUS_WORLD * scale).toBeLessThan(separation)
    }
  })

  it('leaves markers alone once they are already large enough on screen', () => {
    expect(playerMarkerScale(TARGET_RADIUS_CSS / PLAYER_RADIUS_WORLD + 0.1, 500)).toBe(1)
  })

  it('grows small markers toward the target when there is room', () => {
    expect(playerMarkerScale(0.6, 500)).toBeGreaterThan(1.1)
  })
})

describe('ballScale', () => {
  it('keeps the ball beside the passer number, within bounds', () => {
    for (const round of rounds) {
      const scale = ballScale(round, 1)
      expect(scale).toBeGreaterThanOrEqual(0.55)
      expect(scale).toBeLessThanOrEqual(1)
      const gap = Math.hypot(
        round.scenario.ball.position.x - round.passer.position.x,
        round.scenario.ball.position.y - round.passer.position.y,
      ) * 10
      // The ball's near edge stays clear of the digit (half-width 4.5 world px).
      if (scale > 0.55) expect(gap - BALL_RADIUS_WORLD * scale).toBeGreaterThanOrEqual(4.5 + 1.99)
    }
  })
})
