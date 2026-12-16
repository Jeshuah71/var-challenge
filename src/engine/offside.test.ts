/**
 * Unit tests for the offside detection engine.
 * Verifies that the game applies the expected
 * positioning rules correctly.
 */

import { describe, it, expect } from 'vitest'

import {
  getSecondLastDefender,
  getOffsideLine,
  evaluateOffside

 } from './offside'

import type { Player, Scenario} from '../types/game'

// Example defenders used to test our algorithm.
// Intentionally unordered to verify the sorting logic.
const defenders: Player[] = [
  {
    id: 1,
    team: 'defender',
    position: { x: 75, y: 20 },
    isGoalkeeper: false
  },
  {
    id: 2,
    team: 'defender',
    position: { x: 102, y: 34 },
    isGoalkeeper: true
  },
  {
    id: 3,
    team: 'defender',
    position: { x: 88, y: 40 },
    isGoalkeeper: false
  }
]

// Group tests related to finding the second-last opponent.
describe('getSecondLastDefender', () => {

  // Verify that the correct defender is selected.
  it('returns the second-last opponent', () => {

    // Execute the function with our sample defenders.
    const result = getSecondLastDefender(defenders)

    // The second-last opponent should be at 88 meters.
    expect(result.position.x).toBe(88)

    // Verify that we selected the correct player.
    expect(result.id).toBe(3)
  })
})


// Verify that the engine rejects scenarios
// without enough opponents to calculate offside.
it('throws an error when fewer than two defenders exist', () => {

  // Create an array containing only one defender.
  const singleDefender = [defenders[0]]

  // Verify that the function throws the expected error.
  expect(() => getSecondLastDefender(singleDefender))
    .toThrow('At least two defenders are required')
})


// Verify that sorting does not modify the original array.
it('does not mutate the original defenders array', () => {

  // Store an independent copy of the original data.
  const originalDefenders = structuredClone(defenders)

  // Execute the sorting algorithm.
  getSecondLastDefender(defenders)

  // Compare the original array against the saved copy.
  expect(defenders).toEqual(originalDefenders)
})


// Verify that the goalkeeper can be the second-last
// opponent when another defender is closer to the goal.
it('handles a goalkeeper outside the usual position', () => {

  // Create a scenario where a defender is behind the goalkeeper.
  const unusualDefenders: Player[] = [
    {
      id: 1,
      team: 'defender',
      position: { x: 100, y: 34 },
      isGoalkeeper: false
    },
    {
      id: 2,
      team: 'defender',
      position: { x: 90, y: 30 },
      isGoalkeeper: true
    },
    {
      id: 3,
      team: 'defender',
      position: { x: 75, y: 20 },
      isGoalkeeper: false
    }
  ]

  // Find the second-last opponent regardless of their role.
  const result = getSecondLastDefender(unusualDefenders)

  // The goalkeeper should now be the second-last opponent.
  expect(result.isGoalkeeper).toBe(true)
  expect(result.position.x).toBe(90)
})


// Group tests related to calculating the VAR reference line.
describe('getOffsideLine', () => {

  // Run the same test with different ball positions.
  // Our existing second-last defender is at 88 meters.
  it.each([
    { ballX: 70, expected: 88 },
    { ballX: 90, expected: 90 },
    { ballX: 88, expected: 88 },
  ])(
    'returns $expected when the ball is at $ballX meters',
    ({ ballX, expected }) => {

      // Create a ball at the specified coordinates.
      const ball = {
        position: { x: ballX, y: 34 }
      }

      // Calculate the offside reference line.
      const result = getOffsideLine(defenders, ball)

      // Verify the calculated line.
      expect(result).toBe(expected)
    }
  )
})


// Group tests related to the final offside decision.
describe('evaluateOffside', () => {

  // Test different attacking positions and expected decisions.
  it.each([
    { attackerX: 75, ballX: 70, expected: 'onside' },
    { attackerX: 88, ballX: 70, expected: 'onside' },
    { attackerX: 88.01, ballX: 70, expected: 'offside' },
    { attackerX: 95, ballX: 70, expected: 'offside' },
    { attackerX: 89, ballX: 90, expected: 'onside' },
    { attackerX: 90, ballX: 90, expected: 'onside' },
  ])(
    'returns $expected when attacker is at $attackerX and ball at $ballX',
    ({ attackerX, ballX, expected }) => {

      // Construct a complete scenario using our test inputs.
      const scenario: Scenario = {
        id: 1,

        // Position the receiving attacker.
        attacker: {
          id: 10,
          team: 'attacker',
          position: { x: attackerX, y: 34 },
          isGoalkeeper: false
        },

        // Reuse the existing defenders.
        defenders,

        // Position the ball at the moment of the pass.
        ball: {
          position: { x: ballX, y: 34 }
        }
      }

      // Execute the offside detection engine.
      const result = evaluateOffside(scenario)

      // Verify that the decision is correct.
      expect(result).toBe(expected)
    }
  )

  // Verify that the halfway line protects an attacker
  // who is still inside their own half.
  it('keeps an attacker in their own half onside', () => {

    // Move all opposing players into the attacking team's half.
    const advancedDefenders: Player[] = [
      {
        id: 1,
        team: 'defender',
        position: { x: 45, y: 34 },
        isGoalkeeper: true
      },
      {
        id: 2,
        team: 'defender',
        position: { x: 40, y: 20 },
        isGoalkeeper: false
      }
    ]

    // The attacker is ahead of both opponents
    // but has not crossed the halfway line.
    const scenario: Scenario = {
      id: 2,
      attacker: {
        id: 10,
        team: 'attacker',
        position: { x: 50, y: 34 },
        isGoalkeeper: false
      },
      defenders: advancedDefenders,
      ball: {
        position: { x: 35, y: 34 }
      }
    }

    // The halfway line should prevent an offside decision.
    expect(evaluateOffside(scenario)).toBe('onside')
  })
})
