import { expect, it } from 'vitest'
import { sampleScenario } from '../engine/sampleScenario'
import { analyzeScenario } from './analysis'

function play(x: number, ball: number, line = 88) {
  const scenario = structuredClone(sampleScenario)
  scenario.attacker.position.x = x
  scenario.ball.position.x = ball
  scenario.defenders = [75, 102, line].map((dx, i) => ({
    id: i + 1, team: 'defender', isGoalkeeper: i === 1,
    position: { x: i === 0 ? Math.min(dx, line - 1) : dx, y: 20 + i * 10 },
  }))
  return scenario
}

it.each([
  [75, 70, -1300], [88, 70, 0], [88.01, 70, 1], [95, 70, 700],
  [89, 90, -100], [90, 90, 0], [88, 88, 0],
])('measures receiver %s with ball %s', (x, ball, marginCm) => {
  const scenario = play(x, ball)
  const before = structuredClone(scenario)
  const result = analyzeScenario(scenario)
  expect(result).toMatchObject({
    marginCm, correctDecision: marginCm > 0 ? 'offside' : 'onside',
    secondLastDefenderId: 3, offsideLineX: ball === 90 ? 90 : 88,
    reference: ball === 90 ? 'ball' : 'second-last-defender',
    referencePosition: ball === 90 ? scenario.ball.position : scenario.defenders[2].position,
  })
  expect(scenario).toEqual(before)
})

it('uses halfway even beyond both opponents', () => {
  const scenario = play(50, 35, 40)
  scenario.defenders.shift()
  scenario.defenders[0].position.x = 45
  expect(analyzeScenario(scenario)).toMatchObject({
    reference: 'halfway-line', referencePosition: { x: 52.5, y: 34 },
    correctDecision: 'onside', marginCm: -250,
  })
})

it('resolves halfway ties in defender, ball, halfway order', () => {
  expect(analyzeScenario(play(52.5, 52.5, 50)).reference).toBe('ball')
  for (const ball of [50, 52.5]) {
    expect(analyzeScenario(play(52.5, ball, 52.5)).reference).toBe('second-last-defender')
  }
})

it('includes a displaced goalkeeper and propagates missing opponents', () => {
  const scenario = play(90, 70, 75)
  scenario.defenders[0].position.x = 100
  scenario.defenders[1].position.x = 90
  expect(analyzeScenario(scenario).secondLastDefenderId).toBe(2)
  scenario.defenders.length = 1
  expect(() => analyzeScenario(scenario)).toThrow('At least two defenders')
})

it('analyzes the sample and surfaces sub-centimeter contradictions', () => {
  expect(analyzeScenario(sampleScenario)).toMatchObject({
    marginCm: 300, correctDecision: 'offside', secondLastDefenderId: 4,
  })
  expect(() => analyzeScenario(play(88.001, 70))).toThrow('margin')
})
