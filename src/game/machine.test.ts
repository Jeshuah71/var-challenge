import { expect, it } from 'vitest'
import { evaluateOffside } from '../engine/offside'
import type { GameEvent, GameState, TimingMode } from './contracts'
import { generateRound } from './generator'
import { createInitialState, gameReducer, getRemainingMs } from './machine'

function step(state: GameState, event: GameEvent) {
  const next = gameReducer(state, event)
  const count = next.phase === 'complete' ? 10 : next.roundIndex + Number(next.phase === 'review')
  expect(next.results).toHaveLength(count)
  expect(next.score).toBe(next.results.reduce((sum, r) => sum + r.points, 0))
  expect(next.round === null).toBe(next.phase === 'ready')
  return next
}

function ignored(state: GameState, ...events: GameEvent[]) {
  for (const event of events) expect(step(state, event)).toBe(state)
}

const start = { type: 'START', seed: ' ab12 ', timingMode: 'standard' } as const
const next = { type: 'NEXT_ROUND' } as const
const restart = { type: 'RESTART' } as const
const reset = { type: 'RESET' } as const
const freeze = { type: 'APPROACH_COMPLETE', at: 100, roundKey: 1 } as const
const decide = { type: 'DECIDE', at: 150, roundKey: 1, decision: 'onside' } as const
const timeout = { type: 'TIMEOUT', at: 3100, roundKey: 1 } as const
const ready = createInitialState('AB12')

function begin(timingMode: TimingMode = 'standard') {
  return step(ready, { ...start, timingMode })
}

it('rejects invalid starts and phase mismatches by identity', () => {
  expect(ready.timingMode).toBe('standard')
  ignored(ready, reset, restart, next, freeze, decide, timeout, { ...start, seed: '!!' })
  const approach = begin()
  ignored(approach, start, decide, next, timeout)
  ignored(step(approach, freeze), start, next, freeze)
})

it('ignores invalid, stale and pre-window timestamps', () => {
  const approach = begin()
  const active = step(approach, freeze)
  for (const at of [NaN, Infinity, -Infinity, -1]) {
    ignored(approach, { ...freeze, at })
    ignored(active, { ...decide, at }, { ...timeout, at })
    expect(getRemainingMs(active, at)).toBe(3000)
  }
  ignored(active, { ...decide, at: 99 }, { ...timeout, at: 99 })
  expect(getRemainingMs(active, 99)).toBe(3000)
})

for (const timingMode of ['standard', 'relaxed', 'practice'] as const) {
  const limit = { standard: 3000, relaxed: 10000, practice: null }[timingMode]
  it('plays and replays ten rounds in ' + timingMode, () => {
    let state = begin(timingMode)
    for (let i = 0; i < 10; i++) {
      const roundKey = i + 1
      const round = generateRound('AB12', i)
      expect(state.phase).toBe('approach')
      expect(state.roundKey).toBe(roundKey)
      expect(state.round).toEqual(round)
      expect(getRemainingMs(state, 100)).toBe(limit === null ? null : 0)
      ignored(state, next, { ...freeze, roundKey: i })
      const at = 20000 * i
      state = step(state, { ...freeze, roundKey, at })
      expect(state.phase).toBe('decision')
      expect(getRemainingMs(state, at + 50)).toBe(limit === null ? null : limit - 50)
      ignored(state, { ...decide, roundKey: i, at }, { ...timeout, roundKey: i, at: at + 15000 })
      const decision = evaluateOffside(round.scenario)
      const reactionMs = limit === null ? 15000 : 0
      const event = { ...decide, decision, roundKey, at: at + reactionMs }
      state = step(state, event)
      expect(state.phase).toBe('review')
      expect(state.results[i]).toMatchObject({ correct: true, answer: decision, reactionMs })
      expect(state.results[i].points).toBeGreaterThan(0)
      ignored(state, event, { ...timeout, roundKey, at: at + 16000 }, start, freeze)
      state = step(state, next)
    }
    expect(state.phase).toBe('complete')
    ignored(state, next, decide, timeout, freeze)
    expect(step(state, restart)).toEqual({ ...begin(timingMode), roundKey: 11 })
    expect(step(state, { ...start, seed: 'XYZ9' })).toMatchObject({
      seed: 'XYZ9', phase: 'approach', score: 0, results: [], roundKey: 11, timingMode: 'standard',
    })
    expect(step(state, reset)).toEqual({ ...createInitialState('AB12', timingMode), roundKey: 10 })
  })

  it('enforces the decision window in ' + timingMode, () => {
    const active = step(begin(timingMode), freeze)
    if (limit === null) {
      ignored(active, { ...timeout, at: 1e6 })
      expect(getRemainingMs(active, 1e6)).toBeNull()
      return
    }
    const deadline = 100 + limit
    ignored(active, { ...timeout, at: deadline - 0.25 })
    expect(getRemainingMs(active, deadline - 0.25)).toBe(0.25)
    expect(getRemainingMs(active, deadline + 1)).toBe(0)
    const verdict = evaluateOffside(generateRound('AB12', 0).scenario)
    const decision = verdict === 'onside' ? 'offside' : 'onside'
    const wrong = step(active, { ...decide, at: deadline - 0.25, decision })
    expect(wrong.results[0]).toMatchObject({ correct: false, points: 0, reactionMs: limit - 0.25 })
    for (const at of [deadline, deadline + 10]) {
      const expired = step(active, { ...timeout, at })
      expect(expired.results[0]).toMatchObject({
        correct: false, answer: 'timeout', reactionMs: null, points: 0,
      })
      expect(step(active, { ...decide, at, decision: verdict })).toEqual(expired)
      ignored(expired, decide, timeout, { ...timeout, at })
    }
  })
}

it('isolates restarted and reset games from old callbacks', () => {
  const first = begin()
  const active = step(first, freeze)
  const review = step(active, { ...decide, decision: evaluateOffside(generateRound('AB12', 0).scenario) })
  const second = step(review, next)
  for (const state of [first, active, review, second]) {
    for (const fresh of [step(state, restart), step(step(state, reset), start)]) {
      expect(fresh).toEqual({ ...first, roundKey: state.roundKey + 1 })
      ignored(fresh, { ...freeze, roundKey: state.roundKey })
      const current = step(fresh, { ...freeze, roundKey: fresh.roundKey })
      ignored(current, { ...decide, roundKey: state.roundKey }, { ...timeout, roundKey: state.roundKey })
    }
  }
})
