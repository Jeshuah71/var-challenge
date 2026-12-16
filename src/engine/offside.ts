/**
 * Offside detection engine.
 * Contains the mathematical logic used to evaluate
 * player positions during an attacking play.
 */

import type { Player, Ball, Scenario, Decision } from '../types/game'
// Standard field length used by our simulation in meter
const FIELD_LENGTH = 105

// Calculate the midfield position
// Players cannot be offside in their own half.
const HALFWAY_LINE = FIELD_LENGTH / 2

/**
 * Finds the second-last opponent based on
 * horizontal position on the field.
 *
 * @param defenders - Opposing players, including the goalkeeper.
 * @returns The second-last opponent.
 */
export function getSecondLastDefender(
  defenders: Player[]
): Player {

  // Ensure there are enough opponents to evaluate the play.
  if (defenders.length < 2) {
    throw new Error('At least two defenders are required')
  }

  // Create a shallow copy to avoid modifying the original array.
  // Sort players from closest to farthest from the right goal line.
  const sortedDefenders = [...defenders].sort(
    (a, b) => b.position.x - a.position.x
  )

  // Arrays start at index 0, so index 1
  // represents the second-last opponent.
  return sortedDefenders[1]
}


/**
 * Calculates the offside reference line in meters.
 * Assumes the attacking team moves toward the right.
 *
 * @param defenders - Opposing players on the field.
 * @param ball - Ball position at the moment of the pass.
 * @returns The horizontal coordinate of the offside line.
 */
export function getOffsideLine(
  defenders: Player[],
  ball: Ball
): number {

  // Find the second-last opponent using our previous function.
  const secondLastDefender = getSecondLastDefender(defenders)

  // Extract the opponent's horizontal coordinate.
  const defenderX = secondLastDefender.position.x

  // Extract the ball's horizontal coordinate.
  const ballX = ball.position.x

  // Select the reference point closest to the attacking goal.
  // This also prevents offside decisions in the attacker's own half.
  return Math.max(defenderX, ballX, HALFWAY_LINE)
}

/**
 * Evaluates whether the receiving attacker is offside
 * at the moment the ball is passed.
 *
 * @param scenario - Complete attacking scenario.
 * @returns The final offside decision.
 */
export function evaluateOffside(scenario: Scenario): Decision {

  // Calculate the offside reference line.
  const offsideLine = getOffsideLine(
    scenario.defenders,
    scenario.ball
  )

  // Extract the attacker's horizontal position.
  const attackerX = scenario.attacker.position.x

  // The attacker must be strictly beyond the line
  // to be considered offside.
  if (attackerX > offsideLine) {
    return 'offside'
  }

  // An attacker behind or level with the line is onside.
  return 'onside'
}
