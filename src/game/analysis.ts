import { evaluateOffside, getOffsideLine, getSecondLastDefender, HALFWAY_LINE } from '../engine/offside'
import type { Scenario } from '../types/game'
import type { RoundAnalysis } from './contracts'

export function analyzeScenario(scenario: Scenario): RoundAnalysis {
  const { attacker, defenders, ball } = scenario
  const defender = getSecondLastDefender(defenders)
  const offsideLineX = getOffsideLine(defenders, ball)
  const correctDecision = evaluateOffside(scenario)
  const attackerX = attacker.position.x
  // Recover each integer separately to avoid binary subtraction errors near level.
  const marginCm = Math.round(attackerX * 100) - Math.round(offsideLineX * 100)
  if ((marginCm > 0) !== (correctDecision === 'offside')) {
    throw new Error('Centimeter margin disagrees with engine verdict')
  }

  // Match the engine's exact coordinate in priority order so ties have one stable marker.
  const source: Pick<RoundAnalysis, 'reference' | 'referencePosition'> = defender.position.x === offsideLineX
    ? { reference: 'second-last-defender', referencePosition: defender.position }
    : ball.position.x === offsideLineX
      ? { reference: 'ball', referencePosition: ball.position }
      : { reference: 'halfway-line', referencePosition: { x: HALFWAY_LINE, y: attacker.position.y } }
  return {
    correctDecision, offsideLineX, attackerX, marginCm,
    secondLastDefenderId: defender.id, ...source,
  }
}
