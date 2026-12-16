/**
 * Fixed attacking scenario used to validate
 * rendering and offside detection.
 */

import type { Scenario } from '../types/game'

export const sampleScenario: Scenario = {
  id: 1,

  // Attacker receiving the pass.
  attacker: {
    id: 13,
    team: 'attacker',
    position: { x: 85, y: 34 },
    isGoalkeeper: false
  },

  // Opposing defensive formation.
  defenders: [
    {
      id: 1,
      team: 'defender',
      position: { x: 102, y: 34 },
      isGoalkeeper: true
    },
    {
      id: 4,
      team: 'defender',
      position: { x: 82, y: 22 },
      isGoalkeeper: false
    },
    {
      id: 5,
      team: 'defender',
      position: { x: 80, y: 43 },
      isGoalkeeper: false
    },
    {
      id: 3,
      team: 'defender',
      position: { x: 76, y: 55 },
      isGoalkeeper: false
    }
  ],

  // Ball location at the moment of the pass.
  ball: {
    position: { x: 65, y: 28 }
  }
}
