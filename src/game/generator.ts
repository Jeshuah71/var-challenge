import { getOffsideLine, HALFWAY_LINE } from '../engine/offside'
import type { Player } from '../types/game'
import { analyzeScenario } from './analysis'
import type { Rng, RoundSetup } from './contracts'
import { bandsCm, difficultyForRound } from './difficulty'
import { createRng } from './rng'

function position(x: number, y: number) {
  return { x: x / 100, y: y / 100 }
}

function formation(rng: Rng, roundIndex: number, margin: number): RoundSetup {
  const difficulty = difficultyForRound(roundIndex)
  const advanced = difficulty === 'hard' || difficulty === 'expert'
  const midfield = advanced && rng.chance(0.2)
  const ballAhead = !midfield && difficulty !== 'easy' && rng.chance(0.3)
  const backLine = midfield
    ? Math.round(HALFWAY_LINE * 100) - rng.int(100, 500)
    : rng.int(6200, 8600)
  const ballX = backLine + (ballAhead ? rng.int(100, 550) : -rng.int(200, 900))

  // Lanes are 8 m apart with ±2 m jitter, leaving at least 4 m even
  // during interpolation. Only the passer shares the ball's lane.
  const lanes = [1000, 1800, 2600, 4200, 5000, 5800]
  function lane() {
    const [center] = lanes.splice(rng.int(0, lanes.length - 1), 1)
    return center + rng.int(-200, 200)
  }

  const motions: RoundSetup['motions'] = []
  function player(id: number, team: Player['team'], x: number, y: number, run: number): Player {
    const p = { id, team, position: position(x, y), isGoalkeeper: id === 1 }
    motions.push({ player: p, start: position(x - run, y) })
    return p
  }

  const ballY = lane()
  const run = rng.int(180, 400)
  const passer = player(8, 'attacker', ballX - rng.int(100, 200), ballY, run)
  const ball = { position: position(ballX, ballY) }
  const backs = [4, 5, 6]
  // Rotate the shirt setting the back line so its number cannot cue the answer.
  const [leader] = backs.splice(rng.int(0, 2), 1)
  const defenders = [
    player(1, 'defender', rng.int(9600, 10200), rng.int(3200, 3600), rng.int(-80, 80)),
    player(leader, 'defender', backLine, lane(), rng.int(-200, 200)),
    ...backs.map(id => player(id, 'defender', backLine - rng.int(30, 700), lane(), rng.int(-200, 200))),
  ]
  const lineCm = Math.round(getOffsideLine(defenders, ball) * 100)
  const attacker = player(9, 'attacker', lineCm + margin, lane(), rng.int(300, 600))
  const supportingAttackers = rng.chance(0.65)
    ? [player(11, 'attacker', lineCm - rng.int(150, 900), lane(), rng.int(150, 450))]
    : []

  return {
    roundIndex, difficulty, scenario: { id: roundIndex + 1, attacker, defenders, ball },
    passer, supportingAttackers, motions, ballStart: position(ballX - run, ballY),
    approachDurationMs: rng.int(1200, 1800),
  }
}

export function generateRound(seed: string, roundIndex: number): RoundSetup {
  const [min, max] = bandsCm[difficultyForRound(roundIndex)]
  const rng = createRng(seed + ':' + roundIndex)
  const intended = rng.chance(0.5) ? 'offside' : 'onside'
  // Level belongs exclusively to onside, so sample the verdict before the magnitude.
  const margin = intended === 'offside' ? rng.int(Math.max(1, min), max) : -rng.int(min, max)
  // Resample whole formations on the same local stream, preserving intent and replay.
  for (let attempt = 0; attempt < 8; attempt++) {
    const round = formation(rng, roundIndex, margin)
    const analysis = analyzeScenario(round.scenario)
    if (analysis.correctDecision === intended && analysis.marginCm === margin) return round
  }
  throw new Error('Unable to generate a consistent round')
}
