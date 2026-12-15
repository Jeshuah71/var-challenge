/**
 * Represents a position on the soccer field.
 * All coordinates are measured in meters.
 */
export interface Position {
  // Horizontal position along the field's length.
  x: number

  // Vertical position along the field's width.
  y: number
}


/**
 * Represents a soccer player participating
 * in an offside scenario.
 */
export interface Player {
  // Unique identifier for each player.
  id: number

  // Identifies which team the player belongs to.
  team: 'attacker' | 'defender'

  // Current location of the player on the field.
  // Reuses the previously defined Position interface.
  position: Position

  // Indicates whether this player is the goalkeeper.
  isGoalkeeper: boolean
}

/**
 * Soccer Ball at the moment a pass is made
 */

export interface Ball {
  // Current coordinates of the ball on the field
  position: Position
}

/**
 * Represents a complete offside challenge at
 * the exact moment the ball is passed.
 */
export interface Scenario {
  // Unique identifier for the scenario.
  id: number

  // Attacking player receiving the pass.
  attacker: Player

  // Opposing players, including the goalkeeper.
  defenders: Player[]

  // Location of the ball when the pass is made.
  ball: Ball
}

/**
 * Defines the two possible decisions
 * for an offside challenge.
 */
export type Decision = 'onside' | 'offside'
