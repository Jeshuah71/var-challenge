import { describe, expect, it } from 'vitest'
import { TOTAL_ROUNDS, type GameState } from '../game/contracts'
import { analyzeScenario } from '../game/analysis'
import { generateRound } from '../game/generator'
import { createInitialState, gameReducer } from '../game/machine'
import { computeStats } from '../game/stats'
import { normalizeSeed, parseTimingMode } from '../game/seed'
import { buildShareText, buildShareUrl } from './share'
import { difficultyBreakdown, explainResult, refereeRank } from './selectors'

/** Plays a full game through the real reducer. `answer(i)` returns a decision or null for a timeout. */
function playGame(seed: string, mode: 'standard' | 'relaxed' | 'practice', answer: (i: number, correct: 'onside' | 'offside') => 'onside' | 'offside' | null): GameState {
  let state = gameReducer(createInitialState(seed), { type: 'START', seed, timingMode: mode })
  let clock = 1000
  for (let i = 0; i < TOTAL_ROUNDS; i++) {
    state = gameReducer(state, { type: 'APPROACH_COMPLETE', roundKey: state.roundKey, at: clock })
    const round = state.round
    if (!round) throw new Error('missing round')
    const correct = analyzeScenario(round.scenario).correctDecision
    const decision = answer(i, correct)
    state = decision === null
      ? gameReducer(state, { type: 'TIMEOUT', roundKey: state.roundKey, at: clock + 3000 })
      : gameReducer(state, { type: 'DECIDE', roundKey: state.roundKey, decision, at: clock + 800 })
    state = gameReducer(state, { type: 'NEXT_ROUND' })
    clock += 5000
  }
  return state
}

describe('buildShareUrl', () => {
  it('round-trips through the engine seed and mode parsers', () => {
    const url = new URL(buildShareUrl('https://example.com/var-challenge/?ref=x#top', 'K7Q2MX', 'relaxed'))
    expect(normalizeSeed(url.searchParams.get('seed') ?? '')).toBe('K7Q2MX')
    expect(parseTimingMode(url.searchParams.get('mode'))).toBe('relaxed')
    expect(url.searchParams.get('ref')).toBe('x')
    expect(url.pathname).toBe('/var-challenge/')
    expect(url.hash).toBe('')
  })
})

describe('buildShareText', () => {
  it('states the score, the mode and the seed, and uses text symbols only', () => {
    const state = playGame('SHARE1', 'standard', (i, correct) => (i === 2 ? null : i === 4 ? (correct === 'onside' ? 'offside' : 'onside') : correct))
    const stats = computeStats(state.results)
    const text = buildShareText({ seed: state.seed, timingMode: state.timingMode, stats, results: state.results })
    expect(text).toContain(`${stats.correct}/10 correct, ${stats.score} points`)
    expect(text).toContain('Mode: Standard (3 s)')
    expect(text).toContain('Seed: SHARE1')
    expect(text).toContain('✓ ✓ – ✓ ✕')
    // No emoji: every character outside the Basic Multilingual Plane is rejected.
    expect([...text].every(ch => (ch.codePointAt(0) ?? 0) <= 0xffff)).toBe(true)
  })

  it('stays accurate when every round times out', () => {
    const state = playGame('ALLOUT', 'standard', () => null)
    const stats = computeStats(state.results)
    expect(stats).toMatchObject({ correct: 0, score: 0, timeouts: 10, averageReactionMs: null, closestCorrectCm: null, bestStreak: 0 })
    const text = buildShareText({ seed: state.seed, timingMode: state.timingMode, stats, results: state.results })
    expect(text).toContain('0/10 correct, 0 points')
    expect(text).not.toContain('Closest correct call')
    expect(text).not.toContain('Average reaction')
    expect(refereeRank(stats).title).toBe('Trainee referee')
  })

  it('shows the practice mode as untimed', () => {
    const state = playGame('PRACT1', 'practice', (_, correct) => correct)
    const stats = computeStats(state.results)
    expect(buildShareText({ seed: state.seed, timingMode: 'practice', stats, results: state.results })).toContain('Mode: Practice (Untimed)')
    expect(refereeRank(stats).title).toBe('Elite VAR')
  })
})

describe('explainResult', () => {
  it('describes the distance and the reference for every round of many games, and agrees with marginCm', () => {
    for (const seed of ['EXPL01', 'EXPL02', 'EXPL03', 'EXPL04', 'EXPL05', 'EXPL06']) {
      const state = playGame(seed, 'standard', (_, correct) => correct)
      for (const result of state.results) {
        const text = explainResult(result, 9)
        expect(text.startsWith('#9') || text.startsWith('The second-last defender and the ball')).toBe(true)
        if (result.analysis.marginCm === 0) expect(text).toContain('Level counts as onside')
        else if (result.analysis.reference !== 'halfway-line') expect(text).toContain(result.analysis.marginCm > 0 ? 'beyond' : 'behind')
      }
    }
  })
})

/** C7-02 regression: the per-tier breakdown is the engine's byDifficulty, in play order. */
describe('difficultyBreakdown', () => {
  it('matches computeStats for a mixed match', () => {
    // Wrong on round 2 (easy), timeout on round 5 (medium), wrong on round 9 (expert).
    const state = playGame('TIERS1', 'standard', (i, correct) =>
      i === 4 ? null : i === 1 || i === 8 ? (correct === 'onside' ? 'offside' : 'onside') : correct)
    const rows = difficultyBreakdown(computeStats(state.results))
    expect(rows.map(r => [r.label, r.correct, r.total])).toEqual([
      ['Easy', 2, 3], ['Medium', 2, 3], ['Hard', 2, 2], ['Expert', 1, 2],
    ])
  })

  it('shows every tier full for a perfect match', () => {
    const rows = difficultyBreakdown(computeStats(playGame('TIERS2', 'practice', (_, correct) => correct).results))
    expect(rows.map(r => [r.correct, r.total])).toEqual([[3, 3], [3, 3], [2, 2], [2, 2]])
  })

  it('shows zero correct in every tier when every round times out', () => {
    const rows = difficultyBreakdown(computeStats(playGame('TIERS3', 'standard', () => null).results))
    expect(rows.map(r => [r.correct, r.total])).toEqual([[0, 3], [0, 3], [0, 2], [0, 2]])
  })
})

/**
 * C7-04 regression: halfway-line explanations. When the halfway line sets
 * the offside line, only the second-last defender and the ball are known to
 * be in the receiver's own half (the goalkeeper never is), and an onside
 * receiver is in their own half.
 */
describe('explainResult for the halfway line', () => {
  function halfwayResult(sign: -1 | 0 | 1) {
    for (let s = 0; s < 4000; s++) for (let i = 6; i < 10; i++) {
      const round = generateRound(`HALF${s}`, i)
      const analysis = analyzeScenario(round.scenario)
      if (analysis.reference === 'halfway-line' && Math.sign(analysis.marginCm) === sign) {
        return { roundIndex: i, difficulty: round.difficulty, answer: analysis.correctDecision, correct: true, reactionMs: 0, points: 0, analysis }
      }
    }
    throw new Error(`no halfway round with sign ${sign}`)
  }

  it('offside: names the second-last defender and the ball, never "the defenders"', () => {
    const text = explainResult(halfwayResult(1), 9)
    expect(text).toContain("The second-last defender and the ball were both in #9's own half")
    expect(text).toContain('the offside line was the halfway line')
    expect(text).not.toMatch(/The defenders/)
  })

  it('onside: places the receiver in their own half', () => {
    expect(explainResult(halfwayResult(-1), 9)).toMatch(/^#9 was \d+ cm inside their own half, where nobody can be offside\.$/)
  })

  it('level: on the halfway line counts as onside', () => {
    expect(explainResult(halfwayResult(0), 9)).toBe('#9 was exactly on the halfway line. Level counts as onside.')
  })

  it('matches TEST735 round 9, offside by 1 cm against the halfway line', () => {
    const round = generateRound('TEST735', 8)
    const analysis = analyzeScenario(round.scenario)
    const text = explainResult({ roundIndex: 8, difficulty: round.difficulty, answer: 'offside', correct: true, reactionMs: 0, points: 0, analysis }, 9)
    expect(text).toContain('#9 was 1 cm past it.')
  })
})
