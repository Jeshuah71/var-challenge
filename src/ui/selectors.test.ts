import { describe, expect, it } from 'vitest'
import type { GameState, RoundResult } from '../game/contracts'
import { computeStats } from '../game/stats'
import { createInitialState, gameReducer } from '../game/machine'
import {
  announcePhase,
  currentStreak,
  describeVerdict,
  explainResult,
  verdictWord,
  formatClock,
  formatMargin,
  formatRound,
} from './selectors'

const result = (correct: boolean, reactionMs: number | null = 500): RoundResult => ({
  roundIndex: 0,
  difficulty: 'easy',
  answer: reactionMs === null ? 'timeout' : 'offside',
  correct,
  reactionMs,
  points: correct ? 100 : 0,
  analysis: {
    correctDecision: 'offside', offsideLineX: 70, attackerX: 72, marginCm: 200,
    reference: 'second-last-defender', referencePosition: { x: 70, y: 30 }, secondLastDefenderId: 4,
  },
})

describe('formatRound', () => {
  it('zero-pads both numbers', () => {
    expect(formatRound(2)).toEqual({ current: '03', total: '10' })
  })
  it('never shows a round past the total', () => {
    expect(formatRound(10).current).toBe('10')
  })
})

describe('currentStreak', () => {
  it('counts trailing correct calls only', () => {
    expect(currentStreak([])).toBe(0)
    expect(currentStreak([result(true), result(false), result(true), result(true)])).toBe(2)
    expect(currentStreak([result(true), result(false, null)])).toBe(0)
  })

  it('never exceeds the engine best streak', () => {
    const sequences = [
      [true, true, false, true],
      [true, true, true],
      [false, false],
    ]
    for (const sequence of sequences) {
      const results = sequence.map(correct => result(correct))
      expect(currentStreak(results)).toBeLessThanOrEqual(computeStats(results).bestStreak)
    }
  })
})

describe('margin copy', () => {
  it('uses centimeters under a meter and meters above', () => {
    expect(formatMargin(42)).toBe('42 cm')
    expect(formatMargin(-99)).toBe('99 cm')
    expect(formatMargin(120)).toBe('1.20 m')
  })

  it('formats consistent engine analyses, with 0 reading as level', () => {
    expect(describeVerdict({ correctDecision: 'offside', marginCm: 42 })).toBe('Offside by 42 cm')
    expect(describeVerdict({ correctDecision: 'onside', marginCm: -250 })).toBe('Onside by 2.50 m')
    expect(describeVerdict({ correctDecision: 'onside', marginCm: 0 })).toBe('Level — onside')
  })
})

/**
 * C7-03 regression: the verdict shown to the player is the engine's
 * correctDecision, never a re-derivation from the sign of marginCm. These
 * analyses are deliberately inconsistent (analyzeScenario would never
 * produce them), so any wording that follows the sign instead of the
 * supplied decision fails.
 */
describe('presentation uses the authoritative engine verdict', () => {
  const contradictory = (correctDecision: 'onside' | 'offside', marginCm: number): RoundResult => {
    const base = result(true)
    return { ...base, answer: correctDecision, analysis: { ...base.analysis, correctDecision, marginCm } }
  }

  it('words the verdict from correctDecision, not from the sign of marginCm', () => {
    expect(verdictWord({ correctDecision: 'onside' })).toBe('Onside')
    expect(describeVerdict({ correctDecision: 'onside', marginCm: 42 })).toBe('Onside by 42 cm')
    expect(describeVerdict({ correctDecision: 'offside', marginCm: -42 })).toBe('Offside by 42 cm')
    expect(describeVerdict({ correctDecision: 'offside', marginCm: 0 })).toBe('Level — offside')
  })

  it('explains which side of the line from correctDecision', () => {
    expect(explainResult(contradictory('onside', 42), 9)).toContain('42 cm behind')
    expect(explainResult(contradictory('offside', -42), 9)).toContain('42 cm beyond')
    // "Level counts as onside" is only stated when the engine says onside.
    expect(explainResult(contradictory('offside', 0), 9)).not.toContain('Level counts as onside')
  })

  it('announces the supplied verdict to screen readers', () => {
    let state: GameState = createInitialState('AUTH01')
    state = gameReducer(state, { type: 'START', seed: 'AUTH01', timingMode: 'practice' })
    state = gameReducer(state, { type: 'APPROACH_COMPLETE', roundKey: state.roundKey, at: 10 })
    state = gameReducer(state, { type: 'DECIDE', roundKey: state.roundKey, decision: 'onside', at: 20 })
    const [real] = state.results
    const flipped: GameState = {
      ...state,
      results: [{ ...real, analysis: { ...real.analysis, correctDecision: real.analysis.correctDecision === 'onside' ? 'offside' : 'onside' } }],
    }
    const word = flipped.results[0].analysis.correctDecision === 'offside' ? /^(Offside|Level — offside)/ : /^(Onside|Level — onside)/
    expect(announcePhase(flipped)).toMatch(word)
  })
})

describe('formatClock', () => {
  it('shows tenths and clamps at zero', () => {
    expect(formatClock(3000)).toBe('3.0')
    expect(formatClock(2449)).toBe('2.4')
    expect(formatClock(-5)).toBe('0.0')
  })
})

describe('announcePhase', () => {
  it('produces a distinct, non-empty message for every phase of a real game', () => {
    let state: GameState = createInitialState('ANNOUNCE')
    const messages = new Set<string>([announcePhase(state)])
    state = gameReducer(state, { type: 'START', seed: 'ANNOUNCE', timingMode: 'standard' })
    messages.add(announcePhase(state))
    state = gameReducer(state, { type: 'APPROACH_COMPLETE', roundKey: state.roundKey, at: 100 })
    messages.add(announcePhase(state))
    state = gameReducer(state, { type: 'DECIDE', roundKey: state.roundKey, decision: 'onside', at: 600 })
    messages.add(announcePhase(state))
    expect(state.phase).toBe('review')
    expect(announcePhase(state)).toMatch(/^(Offside by|Onside by|Level — onside)/)
    for (const message of messages) expect(message.length).toBeGreaterThan(0)
    expect(messages.size).toBe(4)
  })
})
