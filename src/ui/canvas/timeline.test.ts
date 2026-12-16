import { describe, expect, it } from 'vitest'
import { generateRound } from '../../game/generator'
import { analyzeScenario } from '../../game/analysis'
import { REVEAL, approachDuration, approachPose, easeInOutSine, isCloseCall, poseAtPass, revealStages } from './timeline'

const round = generateRound('TIMELINE', 4)

describe('approachPose', () => {
  it('starts every player at their generated start and the ball at ballStart', () => {
    const pose = approachPose(round, 0)
    for (const motion of round.motions) {
      const drawn = pose.players.find(p => p.id === motion.player.id)
      expect(drawn?.position).toEqual(motion.start)
    }
    expect(pose.ball.position).toEqual(round.ballStart)
  })

  it('freezes on the exact evaluated scenario objects, not interpolated copies', () => {
    const pose = approachPose(round, 1)
    const receiver = pose.players.find(p => p.id === round.scenario.attacker.id)
    expect(receiver).toBe(round.scenario.attacker)
    expect(pose.ball).toBe(round.scenario.ball)
    for (const defender of round.scenario.defenders) expect(pose.players).toContain(defender)
    expect(approachPose(round, 1.7)).toEqual(poseAtPass(round))
  })

  it('moves smoothly: no frame jumps more than a small step', () => {
    let previous = approachPose(round, 0)
    for (let frame = 1; frame <= 90; frame++) {
      const pose = approachPose(round, frame / 90)
      for (const player of pose.players) {
        const before = previous.players.find(p => p.id === player.id)
        if (!before) throw new Error('player vanished')
        expect(Math.hypot(player.position.x - before.position.x, player.position.y - before.position.y)).toBeLessThan(0.25)
      }
      previous = pose
    }
  })

  it('draws the receiver last so nobody covers them', () => {
    for (const t of [0, 0.5, 1]) expect(approachPose(round, t).players.at(-1)?.id).toBe(round.scenario.attacker.id)
  })

  it('skips the run under reduced motion', () => {
    expect(approachDuration(round, true)).toBe(0)
    expect(approachDuration(round, false)).toBe(round.approachDurationMs)
  })
})

describe('easing', () => {
  it('pins both ends and clamps outside [0, 1]', () => {
    expect(easeInOutSine(0)).toBe(0)
    expect(easeInOutSine(1)).toBe(1)
    expect(easeInOutSine(-1)).toBe(0)
    expect(easeInOutSine(2)).toBe(1)
  })
})

describe('revealStages', () => {
  it('reveals the reference line, then the attacker line, then the gap, then the verdict', () => {
    const early = revealStages(150, false)
    expect(early.reference).toBeGreaterThan(0)
    expect(early.attacker).toBe(0)
    expect(early.separation).toBe(0)
    expect(early.verdictVisible).toBe(false)

    const middle = revealStages(400, false)
    expect(middle.reference).toBe(1)
    expect(middle.attacker).toBeGreaterThan(0)
    expect(middle.separation).toBe(0)

    expect(revealStages(REVEAL.verdictAt, false).verdictVisible).toBe(true)
    expect(revealStages(REVEAL.total, false)).toEqual({ reference: 1, attacker: 1, separation: 1, verdictVisible: true })
  })

  it('stays within the 600–900 ms brief', () => {
    expect(REVEAL.total).toBeGreaterThanOrEqual(600)
    expect(REVEAL.total).toBeLessThanOrEqual(900)
  })

  it('shows the finished analysis immediately under reduced motion', () => {
    expect(revealStages(0, true)).toEqual({ reference: 1, attacker: 1, separation: 1, verdictVisible: true })
  })
})

describe('isCloseCall', () => {
  it('follows the contract: |marginCm| < 100 or a hard/expert tier', () => {
    const easy = generateRound('CLOSE1', 0)
    const analysis = analyzeScenario(easy.scenario)
    expect(isCloseCall({ ...analysis, marginCm: 99 }, 'easy')).toBe(true)
    expect(isCloseCall({ ...analysis, marginCm: -100 }, 'easy')).toBe(false)
    expect(isCloseCall({ ...analysis, marginCm: 400 }, 'hard')).toBe(true)
  })
})
