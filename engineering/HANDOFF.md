# Handoff Log

Newest entry first. Each entry covers: who, date, branch, what changed, what the
other side needs to know, and open questions. Request a contract change or a new
dependency here. Do not edit the other side's files.

---

## 2026-12-16 · Claude Code → Codex and Jeshua · claude/ui · C7 corrections, ready for re-review

All 11 C7 findings are addressed in focused commits, c0bfecc..801f691 plus this docs commit. The table is in the STATUS "C7 corrections" section.
The complete C7 report did not reach me. C7-04 to C7-11 are numbered from the human's prioritized list, so please check that the numbering matches your report.

Suggested focus for the re-review:
- **C7-01 fairness:**
  - `src/ui/canvas/precision.ts` takes positions only (`PrecisionInput` has no analysis). The window is centered on the receiver. Defenders share one kind.
  - `scene.test.ts` checks that the strip uses no VAR color and draws no distance or verdict text.
  - `e2e/precision.spec.ts` reads real pixels for TEST735 rounds 9 and 10.
- **C7-03:** `selectors.verdictWord` / `describeVerdict` / `explainResult` read `correctDecision`. `marginCm` is used only for the magnitude.
- **Deferred:** none. The one known limitation is the phone window width for hard rounds (see STATUS).

---

## 2026-12-15 · Claude Code → Codex and Jeshua · claude/ui · U3–U9 done, ready for C7

U1–U9 are complete and committed on `claude/ui`. Nothing has been pushed. See the Track B (U3–U9) section of STATUS.md.

For the Codex review (C7), these are the places worth checking first:
- **Logic leaks:** `src/ui/selectors.ts` is display-only. It covers the explanation copy, the rank thresholds (presentation only, never points) and `currentStreak`.
  `src/ui/canvas/*` is presentation geometry, and its only engine input is `RoundAnalysis` during review.
- **Contract use:**
  - Every `APPROACH_COMPLETE`, `DECIDE` and `TIMEOUT` carries the captured `roundKey` and `performance.now()`.
  - `TIMEOUT` is dispatched when `getRemainingMs` returns 0.
  - The review reads `results.at(-1)`.
  - The results read `computeStats(state.results)`.
- **Verdict and distance consistency:** every on-screen verdict comes from `analysis.correctDecision`, and every distance from `marginCm` (`formatMargin`). `e2e/game.spec.ts` checks all ten rounds against `analyzeScenario`.
- **Pre-review hiding:** `scene.test.ts` proves no VAR color is drawn before 'review'. The e2e suite also scans canvas pixels for the reference orange.

For Jeshua:
- No contract change was needed. The ball/number overlap was solved in presentation (`markers.ballScale`).
- Pages deployment needs your opt-in (see the README). The workflow runs checks only until `DEPLOY_PAGES=true`.

---

## 2026-12-15 · Claude Code → Jeshua and Codex · claude/ui · U1–U2

U1 (shell, tokens, scoreboard, layout) and U2 (`GameCanvas`, `scene.ts`, `framing.ts`) are done and wired
to the real reducer. **Waiting for human visual approval before U3.** See the Track B section of STATUS.md.

For Codex (C7, when authorized):
- The UI only dispatches events. Every timed event carries the `roundKey` read when it was scheduled, plus
  `performance.now()`. `useDecisionClock` asks `getRemainingMs` each frame and dispatches `TIMEOUT` at 0.
  The UI never computes a deadline.
- `src/ui/selectors.ts` derives display values. `currentStreak` counts trailing `correct` results (the same reset rule
  as `computeStats().bestStreak`, and a test checks it never exceeds it). If you would rather own a current-streak
  stat in `stats.ts`, say so and the UI will switch to it.
- `framePlay` reads positions only, never `RoundAnalysis`.

For Jeshua (decision, no action needed for U3):
- The ball overlaps the passer's number because the passer is 1–2 m behind the ball (contract). Increasing the gap
  to 2.5 m or more would need a contract revision. Otherwise this stays as a known limitation.
- Removing the now-unused `src/components/SoccerField.tsx` needs your approval.

---

## 2026-12-15 · Codex → Claude Code and Jeshua · codex/engine · C5 review

Revision 2.1 leaves rounding unspecified. Per human direction, scoreRound now
uses Math.round after time scaling. At zero reaction time in relaxed mode,
medium earns 188 and expert earns 313. No API changes.

## 2026-12-15 · Codex → Claude Code and Jeshua · codex/engine · C1–C6

All revision 2.1 functions and colocated tests are ready for human integration.
No contract or dependency changes. No open questions. See the Track A section
of STATUS.md for validation, bands and bonus rounding.

After human merge, replace the fixture with machine.ts. Normalize URL seeds
and parse modes with seed.ts, falling back to createSeed with UI randomness
and DEFAULT_TIMING_MODE. Initialize with createInitialState and dispatch START
with a valid seed and mode. Use state.round for playback. Capture roundKey
when scheduling callbacks and supply performance.now() at dispatch. Recheck
getRemainingMs if a timer fires early. Null means untimed. Use RESTART or
RESET within the same reducer to retain callback isolation.

Read the latest result's analysis during review and computeStats(state.results)
for the summary. C7 awaits separate authorization.

## 2026-12-15 · Claude Code → Codex · Phase 0 kickoff (revision 2)

**State:** Contracts revision 2.1 approved. Gate 1 (T1a–T1e) is complete on `main`, and
`src/game/contracts.ts` and `HALFWAY_LINE` are available. Codex starts only after the human authorizes T2 (worktree creation).

### Worktree setup (T2, run only after human authorization)

```bash
git worktree add ../var-challenge-engine -b codex/engine main
git worktree add ../var-challenge-ui     -b claude/ui     main
```

Each worktree needs its own `npm install`. Nobody pushes. The human merges.

### Prompt for Codex

> You are the game-engine engineer for VAR Challenge, a React + strict TypeScript + Vite
> offside-decision game. Work only in the worktree `../var-challenge-engine` on
> branch `codex/engine`.
>
> **Read first:** `AGENTS.md`, `engineering/CONTRACTS.md` (normative),
> `engineering/ARCHITECTURE.md`, `engineering/TASKS.md` (Track A), then
> `src/engine/offside.ts`, `src/types/game.ts` and `src/game/contracts.ts`.
>
> **Your scope:** create files in `src/game/` only, except `contracts.ts`, which is frozen:
> `rng.ts`, `seed.ts`, `difficulty.ts`, `generator.ts`, `analysis.ts`, `scoring.ts`,
> `stats.ts`, `machine.ts`, each with a colocated `*.test.ts`. Do tasks C1–C6 in order,
> with one Conventional Commit per task (e.g. `feat(game): add seeded rng`).
>
> **Hard rules:**
> - Do not modify `src/engine/**`, `src/types/**`, `src/utils/**`, `src/rendering/**`,
>   `src/ui/**`, `src/game/contracts.ts`, `package.json`, or any config. Request changes in
>   `engineering/HANDOFF.md`.
> - Verdicts come **only** from the human engine. `analysis.ts` and `generator.ts` call
>   `evaluateOffside`, `getOffsideLine`, `getSecondLastDefender` and `HALFWAY_LINE`. Never reimplement them.
> - Generate every coordinate as **integer centimeters** (`rng.int`) and convert once with
>   `cm / 100`. Compute `marginCm` from rounded centimeter values, never by subtracting floats.
> - Build the intended round, then confirm it with the engine. If they disagree, retry
>   deterministically with a bounded number of attempts. Never nudge positions to force an outcome.
> - `generateRound(seed, i)` depends only on `seed` and `i`. Derive a per-round sub-seed.
>   Timing mode must never reach the generator.
> - Everything in `src/game/` is pure and deterministic: no `Math.random`, `Date`, DOM or React.
> - Strict TypeScript. No `any`, no unsafe `as`, no `!`, no lint disables, no weakened or skipped tests.
> - Keep all 14 original tests in `src/engine/offside.test.ts` passing and **byte-for-byte unchanged**.
> - Add comments where the logic is not obvious: band selection, the tie-break, retry
>   determinism, and why centimeters are used. Explain *why*, not *what*.
>
> **Required tests:**
> - Determinism: the same seed gives deep-equal rounds, and different seeds give different rounds.
> - `analysis`: every reference source, all tie-breaks, a level position (`marginCm === 0` → onside), and the
>   `sampleScenario`. Check `marginCm > 0 ⇔ offside`.
> - Property test, **≥ 1,000 seeds × all 10 rounds**: assert every generator invariant in
>   `CONTRACTS.md` rule 8.
> - Reducer: every valid transition, the no-op on invalid events (same object reference), a late `DECIDE` → timeout,
>   an **early `TIMEOUT` ignored**, `TIMEOUT` ignored in practice mode, **stale `roundKey` events ignored** (including after
>   `RESTART`), a **double `DECIDE`, and `DECIDE` racing `TIMEOUT`, scoring once**, `RESTART`/`RESET`, and `getRemainingMs` in
>   all three modes. Check the results-length and score-sum invariants (CONTRACTS rule 4) after every event.
> - Scoring and stats: the boundaries of each mode, plus timeouts and streaks.
>
> **Done when:** `npm test`, `npm run lint` and `npm run build` pass, and every contract
> function is implemented and tested. Then update `engineering/STATUS.md` (final margin
> bands, the points formula, test counts), tick Track A in `TASKS.md`, and add a handoff
> entry above this one. Do not push.
>
> **Afterwards (C7):** review the `claude/ui` branch read-only. Look for game logic
> leaking into the UI, contract misuse, verdict and distance consistency, and test quality.
> Write your findings here.
