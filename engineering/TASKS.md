# Tasks

Status key: `[ ]` todo · `[~]` in progress · `[x]` done. Update this file in the same commit as the work.

## Gate 0 — Human (on `main`, before anything else)

- [x] H1 Fix D1 and commit `SoccerField.tsx` + `drawVARLines.ts` (4cd25e0)
- [x] H2a Decide proposals P1–P4 (approved; P3 and P4 with changes, see STATUS)
- [x] H2b Decide O1–O4 (all recommended options, see STATUS)
- [x] H2c Final approval of `CONTRACTS.md` (rev 2 + 2.1 Gate 1 additions) and go-ahead for Gate 1
- [x] H3 Commit `engineering/`, `AGENTS.md`, `CLAUDE.md` (authorized, committed by Claude)

## Gate 1 — Shared foundation (Claude, on `main`, small)

- [x] T1a `src/game/contracts.ts` verbatim from `CONTRACTS.md`
- [x] T1b Enable `strict: true` (config only, verified clean)
- [x] T1c P1: move the pitch code into `src/rendering/drawPitch.ts`. This is a pure move: the logic is unchanged and the visual output is identical
- [x] T1d P2: `export const HALFWAY_LINE` (one word)
- [x] T1e Vitest config: node by default, jsdom per file
      Each of T1a–T1e is its own commit, and the original 14 tests are byte-for-byte unchanged.
- [ ] T2 Create the worktrees (see `HANDOFF.md`), **only after explicit human authorization**

## Track A — Codex (`codex/engine` worktree, `src/game/**` only)

- [x] C1 `rng.ts` (seeded PRNG, e.g. a string hash + mulberry32) and `seed.ts`. Tests: determinism, distribution sanity, seed validation
- [x] C2 `analysis.ts` wraps the engine: margin, reference source, tie-break. Tests include every human test case
- [x] C3 `difficulty.ts` + `generator.ts`: tiers by round index, about a 50/50 verdict split, margins narrowing by tier,
      level and ball-ahead and own-half cases at higher tiers, positions inside the pitch, unique ids, motions for every player
- [x] C4 Generator property tests over **≥ 1,000 seeds × 10 rounds**: every invariant in CONTRACTS rule 8
- [x] C5 `scoring.ts` + `stats.ts`. Verified final bonus rounding with Math.round. Points formula in `STATUS.md`
- [x] C6 `machine.ts`: reducer with three timing modes, `getRemainingMs`, late `DECIDE` → timeout, early or practice `TIMEOUT` ignored,
      stale `roundKey` ignored, single scoring per round, unsupported events → no-op. Full transition and invariant tests
- [ ] C7 Review the Claude branch (logic leaks into the UI, contract misuse, test quality). Write findings in `HANDOFF.md`

Margin bands (centimeters) and the scoring proposal are in `CONTRACTS.md` rules 7–8. Codex documents the final values in `STATUS.md`.

## Track B — Claude (`claude/ui` worktree)

Track A merged before Track B started, so Track B integrates directly with the real engine (`createInitialState`,
`gameReducer`, `getRemainingMs`, `computeStats`). No fixture or mock reducer exists. Human visual approval is required after U2.

- [x] U1 App shell, design tokens (CSS custom properties), typography, scoreboard header, responsive layout
- [x] U2 `GameCanvas` + `rendering/scene.ts` + `ui/canvas/framing.ts`: DPR scaling, view transform, adaptive portrait framing (P4) with unit tests
      Visual foundation approved by the human with refinements (start screen, player visibility, ball/number overlap).
- [x] U3 Approach animation (rAF, easing, freeze at the pass), `prefers-reduced-motion` support. Every scheduled callback carries `state.roundKey`
- [x] U4 Decision controls: large ONSIDE/OFFSIDE buttons, keyboard (←/→ or O/F), countdown bar (hidden in practice), timing-mode selector on the start screen
- [x] U5 VAR reveal: animate the lines in, verdict banner, distance from `marginCm` ("Offside by 42 cm" / "Level — onside"), explanation from `RoundAnalysis`
- [x] U5b Magnified review for close calls: animated zoom to `frameReview`, center crosshairs (O2), `drawReviewMarker.ts` (O3), Claude-owned line overlay (O4)
- [x] U6 Results screen: stats, round-by-round strip, replay with the same seed, new seed, share (Web Share API → clipboard fallback), `?seed=&mode=` URL. The share text includes the timing mode
- [x] U7 Accessibility pass: live regions, focus management between phases, contrast, timing modes reachable by keyboard, touch targets ≥ 44 px
- [x] U8 Tests: Testing Library integration (full game with a stubbed clock), Playwright smoke (desktop + mobile viewport, seeded run)
- [x] U9 README, `<title>`/meta, `vite base`, `.github/workflows/deploy.yml` (written, not enabled)

## Gate 2 — Integration

- [ ] I1 Merge `codex/engine` → `main` (human review)
- [x] I2 `claude/ui` synced to the merged engine (839fadc). No fixture ever existed; the UI uses the real `generateRound`/`gameReducer`
- [~] I3 Codex reviews (C7). Claude fixes the findings: all 11 C7 findings addressed on `claude/ui`, awaiting the Codex re-review
- [ ] I4 Human review → merge → human deploys

## Acceptance criteria (the whole product)

1. A full 10-round game is playable with mouse, touch, and keyboard only.
2. The same seed produces identical scenarios on any device, in any timing mode, whatever the answers.
3. Every displayed verdict equals `evaluateOffside(scenario)`. The displayed distance is formatted only from the integer `marginCm`.
   `marginCm > 0 ⇔ offside`, and `0` shows as "Level — onside".
4. The play freezes exactly at the pass. Input is accepted only during `decision`. Standard = 3 s, relaxed = 10 s, practice = untimed. A timeout counts as incorrect.
5. Difficulty visibly increases (narrower margins in later rounds).
6. The results screen shows accuracy, score, average reaction time, best streak, closest correct call and per-tier breakdown, plus replay and share (with the mode).
7. Layout works from 360 px to 1440 px wide with no horizontal scroll. Canvas is sharp on high-DPR screens.
8. `npm test`, `npm run lint`, `npm run build`, and Playwright all pass. The original 14 tests are unchanged and passing.
9. No `any`, no non-null `!` outside `main.tsx`, no lint disables, no new runtime dependencies.
10. WCAG 2.1 AA contrast. Reduced motion is respected. State changes are announced to screen readers.
11. In portrait, the receiver, passer, ball, all defenders and the halfway line (when it is the reference) are always in frame. Close calls get a magnified review.
12. The generator passes all invariants over ≥ 1,000 seeds × 10 rounds.
13. Close calls are visually distinguishable before the reveal (no marker overlap, tier-based tightening), and nothing before `'review'` hints at the line or the verdict.
14. Stale, duplicate or early events never change the score or end a round early.
