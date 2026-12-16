# Architecture

Three layers. Each layer depends only on the layers below it.

```
src/ui/**          React components, hooks, canvas scene, animation   (Claude)
   │  dispatches GameEvent, reads GameState
src/game/**        RNG, generator, difficulty, reducer, scoring, stats (Codex)
   │  calls
src/engine/**      offside rules (source of truth)                     (Human)
src/types/**       domain models                                       (Human)
src/utils/**       meter → pixel conversion                            (Human)
src/rendering/**   canvas draw primitives                              (Human; Claude adds new files)
```

## Target layout

```
src/
  types/game.ts                 human   (unchanged)
  engine/offside.ts             human   (P2: `export` added to HALFWAY_LINE, math unchanged)
  engine/offside.test.ts        human   (unchanged)
  engine/sampleScenario.ts      human   (kept for dev/tests)
  utils/coordinates.ts          human   (unchanged)
  rendering/drawPlayer.ts       human
  rendering/drawBall.ts         human
  rendering/drawVARLines.ts     human
  rendering/drawPitch.ts        human   (P1: moved verbatim out of SoccerField.tsx by Claude)
  rendering/scene.ts            claude  composes one frame: view transform → pitch → VAR → players → ball
  rendering/drawReviewMarker.ts claude  magnified-review markers, crosshairs, line overlay (O2–O4)
  game/contracts.ts             shared  (frozen after T1)
  game/rng.ts seed.ts difficulty.ts generator.ts analysis.ts
  game/scoring.ts stats.ts machine.ts  + *.test.ts            codex
  ui/App.tsx, ui/components/*, ui/hooks/*, ui/share.ts, ui/styles/*   claude
  ui/canvas/framing.ts          claude  pure play/review framing geometry (+ tests)
  main.tsx                      claude
e2e/*.spec.ts                   claude  (Playwright)
```

## Runtime flow

1. `ready`: the user picks a timing mode (standard, relaxed or practice) and starts with a random seed, or with `?seed=&mode=` from the URL.
2. `approach`: the UI interpolates each `PlayerMotion.start → player.position` over
   about `approachDurationMs` with `requestAnimationFrame`, then dispatches `APPROACH_COMPLETE`.
3. `decision`: the frame freezes at the pass. The UI shows a countdown from
   `getRemainingMs(state, now)`. A button press or key dispatches `DECIDE`. When
   the countdown reaches 0, the UI dispatches `TIMEOUT`. Practice mode has no countdown.
4. `review`: the UI animates `drawVARLines` in and shows the verdict, the distance from `marginCm`, and the explanation.
   For close calls (`|marginCm| < 100` or a hard/expert tier), it then zooms to `frameReview`.
5. `NEXT_ROUND` repeats from step 2 until round 10. Then `complete` shows the stats, share, and replay.

`useReducer(gameReducer)` holds all game state. Animation progress is local,
transient UI state and never goes into `GameState`.

## Canvas

- The logical resolution stays at 1050×680 (`CANVAS_WIDTH/HEIGHT`). The backing
  store is scaled by `devicePixelRatio` with `ctx.setTransform`, so the human
  draw code keeps working in logical pixels.
- Human draw functions receive interpolated `Player`/`Ball` copies. No draw
  function is changed to support animation.
- Framing: a `FieldRect` in meters is mapped to the canvas with a uniform
  `ctx.setTransform(scale, 0, 0, scale, tx, ty)`, letterboxed. Human code still
  draws in its own 1050×680 space.
  - Landscape: the full pitch.
  - Portrait: the attacking half, adaptively expanded (see CONTRACTS).
  - Play framing never reads `RoundAnalysis`, so it cannot hint at the verdict.
- For accessibility, a visually hidden live region describes each state. The canvas is `role="img"`.

## Testing

| Layer | Tool | Environment |
|---|---|---|
| engine, game | Vitest | node |
| ui | Vitest + Testing Library | jsdom (per-file `@vitest-environment`) |
| end-to-end | Playwright (Chromium, plus one mobile viewport) | `vite preview` |

## Deployment

Static build to GitHub Pages. `vite.config.ts` `base: '/var-challenge/'`. A
workflow file is prepared, but **the human enables Pages and pushes**.
