import { evaluateOffside, getOffsideLine } from '../engine/offside'
import { analyzeScenario } from './analysis'
import { createRng } from './rng'
import type { Position } from '../types/game'
import { expect, it } from 'vitest'
import { generateRound } from './generator'

it('replays each round independently of generation order', () => {
  const first = generateRound('ABCD', 7)
  expect(generateRound('WXYZ', 7).scenario).not.toEqual(first.scenario)
  expect(generateRound('ABCD', 6).motions).not.toEqual(first.motions)
  expect(generateRound('ABCD', 7)).toEqual(first)
})

function valid({ x, y }: Position) {
  return x >= 0 && x <= 105 && y >= 0 && y <= 68 &&
    Math.round(x * 100) / 100 === x && Math.round(y * 100) / 100 === y
}

function distance(a: Position, b: Position) {
  return Math.hypot(a.x - b.x, a.y - b.y)
}

it('checks 1,000 complete seeds against the engine and presentation constraints', () => {
  const tiers = new Set<string>()
  const sources = new Set<string>()
  let offsides = 0
  let levels = 0
  let ownHalf = 0
  const limits = { easy: [200, 500], medium: [75, 199], hard: [25, 74], expert: [0, 24] }

  for (let n = 0; n < 1000; n++) {
    const seed = 'TEST' + n
    for (let i = 0; i < 10; i++) {
      // Keep the failing replay address without allocating a matcher for every pair.
      const check = (ok: boolean, rule: string) => {
        if (!ok) throw new Error([seed, i, rule].join(' / '))
      }
      const round = generateRound(seed, i)
      const { scenario, motions, supportingAttackers, passer, difficulty } = round
      const { ball, attacker, defenders } = scenario
      const players = [attacker, passer, ...defenders, ...supportingAttackers]
      const result = analyzeScenario(scenario)
      const verdict = evaluateOffside(scenario)
      // Replay the first draw independently of formation and retry logic.
      const intended = createRng(seed + ':' + i).chance(0.5) ? 'offside' : 'onside'
      check(verdict === intended && result.correctDecision === verdict, 'intent')
      check(result.offsideLineX === getOffsideLine(defenders, ball), 'line')
      check((result.marginCm > 0) === (verdict === 'offside'), 'sign')
      const [min, max] = limits[difficulty]
      const gap = Math.abs(result.marginCm)
      check(Number.isInteger(gap) && gap >= min && gap <= max, 'band')
      check(round.roundIndex === i && scenario.id === i + 1, 'index')
      check(new Set(players.map(p => p.id)).size === players.length, 'unique shirts')
      check(players.every(p => Number.isInteger(p.id) && p.id >= 1 && p.id <= 99), 'shirts')
      check(motions.length === players.length &&
        players.every(p => motions.filter(m => m.player === p).length === 1), 'motions')
      const behind = Math.round(ball.position.x * 100) - Math.round(passer.position.x * 100)
      check(passer.team === 'attacker' && behind >= 100 && behind <= 200, 'passer')
      for (const support of supportingAttackers) {
        check(analyzeScenario({ ...scenario, attacker: support }).marginCm <= -100, 'support')
      }
      for (const start of [true, false]) {
        const positions = motions.map(m => start ? m.start : m.player.position)
        const center = start ? round.ballStart : ball.position
        check(valid(center) && positions.every(valid), 'coordinates')
        positions.forEach((p, j) => {
          if (motions[j].player !== passer) check(distance(p, center) >= 2.5, 'ball clearance')
          for (let k = 0; k < j; k++) check(distance(p, positions[k]) >= 3.5, 'separation')
        })
      }
      tiers.add(difficulty)
      sources.add(result.reference)
      if (verdict === 'offside') offsides++
      if (gap === 0) levels++
      if (attacker.position.x < 52.5) ownHalf++
    }
  }
  console.info({ offsides, levels, ownHalf })
  expect(offsides).toBeGreaterThanOrEqual(4000)
  expect(offsides).toBeLessThanOrEqual(6000)
  expect(levels).toBeGreaterThan(0)
  expect(ownHalf).toBeGreaterThan(0)
  expect(tiers).toEqual(new Set(Object.keys(limits)))
  expect(sources).toEqual(new Set(['second-last-defender', 'ball', 'halfway-line']))
})
