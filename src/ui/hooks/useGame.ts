/**
 * Owns the single source of game truth: the Codex reducer from src/game.
 *
 * The UI never edits GameState directly. It only dispatches GameEvents, so
 * every rule (timing, scoring, stale-event guards) is enforced in one place.
 */

import { useReducer } from 'react'
import { DEFAULT_TIMING_MODE, type GameState } from '../../game/contracts'
import { createInitialState, gameReducer } from '../../game/machine'
import { createSeed, normalizeSeed, parseTimingMode } from '../../game/seed'

/**
 * Reads `?seed=&mode=` so a shared link replays the same ten scenarios.
 * Invalid or missing values fall back to a fresh seed and the default mode.
 * Randomness is supplied here, in the UI, because src/game must stay pure.
 */
function initialStateFromUrl(): GameState {
  const params = new URLSearchParams(window.location.search)
  const seed = normalizeSeed(params.get('seed') ?? '') ?? createSeed(Math.random)
  const mode = parseTimingMode(params.get('mode')) ?? DEFAULT_TIMING_MODE
  return createInitialState(seed, mode)
}

export function useGame() {
  return useReducer(gameReducer, undefined, initialStateFromUrl)
}
