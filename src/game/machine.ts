import { analyzeScenario } from './analysis'
import {
  DECISION_WINDOW_MS, DEFAULT_TIMING_MODE, TOTAL_ROUNDS,
  type GameEvent, type GameState, type RoundResult, type TimingMode,
} from './contracts'
import { generateRound } from './generator'
import { scoreRound } from './scoring'
import { normalizeSeed, parseTimingMode } from './seed'

export function createInitialState(seed: string, timingMode: TimingMode = DEFAULT_TIMING_MODE): GameState {
  return {
    phase: 'ready', seed: normalizeSeed(seed) ?? '', timingMode, roundIndex: 0,
    roundKey: 0, round: null, decisionStartedAt: null, results: [], score: 0,
  }
}

function approach(state: GameState, roundIndex: number): GameState {
  return {
    ...state, phase: 'approach', roundKey: state.roundKey + 1, roundIndex,
    round: generateRound(state.seed, roundIndex), decisionStartedAt: null,
  }
}

function validTime(at: number) {
  return Number.isFinite(at) && at >= 0
}

export function getRemainingMs(state: GameState, now: number): number | null {
  const limit = DECISION_WINDOW_MS[state.timingMode]
  if (limit === null) return null
  if (state.phase !== 'decision' || state.decisionStartedAt === null) return 0
  if (!validTime(now)) return limit
  const elapsed = Math.max(0, now - state.decisionStartedAt)
  return Math.max(0, limit - elapsed)
}

export function gameReducer(state: GameState, event: GameEvent): GameState {
  const { phase, roundKey, timingMode, decisionStartedAt, round, roundIndex } = state
  if ('roundKey' in event && (event.roundKey !== roundKey || !validTime(event.at))) return state

  switch (event.type) {
    case 'RESET':
      // Preserve the generation counter across the menu so pending callbacks
      // cannot match the first round of a new game.
      return phase === 'ready' ? state : { ...createInitialState(state.seed, timingMode), roundKey }
    case 'START': {
      if (phase !== 'ready' && phase !== 'complete') return state
      const seed = normalizeSeed(event.seed)
      if (!seed || !parseTimingMode(event.timingMode)) return state
      return approach({ ...createInitialState(seed, event.timingMode), roundKey }, 0)
    }
    case 'RESTART':
      if (phase === 'ready') return state
      return approach({ ...state, results: [], score: 0 }, 0)
    case 'NEXT_ROUND':
      if (phase !== 'review') return state
      return roundIndex + 1 === TOTAL_ROUNDS
        ? { ...state, phase: 'complete' }
        : approach(state, roundIndex + 1)
    case 'APPROACH_COMPLETE':
      if (phase !== 'approach') return state
      return { ...state, phase: 'decision', decisionStartedAt: event.at }
    case 'TIMEOUT':
    case 'DECIDE': {
      if (phase !== 'decision' || !round || decisionStartedAt === null ||
          event.at < decisionStartedAt) return state
      // The event timestamp, not callback delivery order, determines expiry.
      // Both paths consume the decision phase in one atomic scoring transition.
      const expired = getRemainingMs(state, event.at) === 0
      if (event.type === 'TIMEOUT' && !expired) return state
      const answer = event.type === 'TIMEOUT' || expired ? 'timeout' : event.decision
      const analysis = analyzeScenario(round.scenario)
      const correct = answer === analysis.correctDecision
      const reactionMs = expired ? null : event.at - decisionStartedAt
      const difficulty = round.difficulty
      const points = scoreRound({ correct, reactionMs, timingMode, difficulty })
      const result: RoundResult = { roundIndex, difficulty, answer, analysis, correct, reactionMs, points }
      return {
        ...state, phase: 'review', decisionStartedAt: null,
        results: [...state.results, result], score: state.score + points,
      }
    }
    default:
      return state
  }
}
