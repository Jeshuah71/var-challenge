# Status

_Last updated: 2026-12-15 by Claude Code (Phase 0, revision 2)_

**Phase:** Gate 1 **complete** (2026-12-15). `CONTRACTS.md` revision 2.1 is approved and frozen.
**Next:** the human reviews Gate 1, then authorizes T2 (worktrees). Track A and Track B have not started.

## Baseline (after Gate 1)

| Check | Result |
|---|---|
| `npm test` | 14/14 pass (`src/engine/offside.test.ts`) |
| `npm run lint` | clean |
| `tsc -b` | clean |
| `strict` | enabled in `tsconfig.app.json` and `tsconfig.node.json`; clean |
| `npm run build` | clean |
| Original test file | SHA-256 `9104901f…89f7`, unchanged since 91f805e |
| Playwright | not installed |
| Git remote | none |

## Existing functionality (human-authored)

- Domain models — `src/types/game.ts`
- Offside engine: second-last opponent, line = `max(defender, ball, halfway)`, strict `>` — `src/engine/offside.ts`
- 14 unit tests — `src/engine/offside.test.ts`
- Meter → pixel conversion (105×68 m → 1050×680 px) — `src/utils/coordinates.ts`
- Pitch rendering — `src/rendering/drawPitch.ts` (moved verbatim from `SoccerField.tsx`, P1)
- Player, ball and VAR-line rendering — `src/rendering/`
- Sample scenario — `src/engine/sampleScenario.ts`
- Distance: pixels only, inside `drawVARLines`. Exact `marginCm` arrives with Codex's `analysis.ts`.

## Defects

| # | Item | Status |
|---|---|---|
| D1 | Players and ball drawn twice in `SoccerField.tsx` | **Resolved** in 4cd25e0 (single pass: VAR → players → ball) |
| D2 | `drawVARLines.ts` untracked | **Resolved** in 4cd25e0 |
| D3 | `strict` not enabled | **Resolved** in T1b |
| D4 | Canvas not DPR-aware | Open → U2 |
| D5 | Pitch functions private to `SoccerField.tsx` | **Resolved** in T1c (`drawPitch.ts`) |
| D6 | `HALFWAY_LINE` not exported | **Resolved** in T1d |
| D7 | Template README, `<title>` | Open → U9 |
| D8 | No `vite base` for Pages | Open → U9 |
| D9 | Player-id uniqueness not enforced | Covered by generator invariant |

## Decisions (human, 2026-12-15)

| # | Decision |
|---|---|
| P1 | **Approved.** Claude moves the pitch drawing into `src/rendering/drawPitch.ts` with no logic changes. The file stays human-owned. |
| P2 | **Approved.** Add `export` to `HALFWAY_LINE`. The math is unchanged. |
| P3 | **Approved with changes.** Three timing modes: Standard 3 s (default), Relaxed 10 s, Practice untimed. The mode appears in shared results and never affects generation. |
| P4 | **Approved with conditions.** Attacking-half zoom in portrait, with adaptive framing that keeps every relevant player, the ball and the reference visible. |
| — | ≥ 1,000-seed validation · original 14 tests unchanged · strict TS · integer-centimeter generation · verdicts only from the engine · verdict/distance consistency · magnified review for close calls · educational comments · no unnecessary deps |

## Contract decisions (human, 2026-12-15)

- **O1 Scoring — tiered speed bonus.** A correct answer earns the tier base (100 / 150 / 200 / 250) plus a speed bonus
  of up to 50 % (standard), 25 % (relaxed) or 0 % (practice). A wrong answer or a timeout scores 0. Scores are only compared within the same mode.
- **O2 Measurement point — center crosshairs.** The engine is unchanged. The review draws a crosshair at each measured center,
  and the explanation states that distance is measured from the player's position marker.
- **O3 Magnified review — `src/rendering/drawReviewMarker.ts` (Claude).** It draws a thin outline and a center point at a constant screen size.
  `drawPlayer.ts` is untouched.
- **O4 VAR lines — use as is, plus an overlay.** `drawVARLines.ts` is used unchanged in the normal review. The magnified view adds a
  Claude-owned overlay that reads `RoundAnalysis`.

No open contract items remain.

## Gate 1 additions (human, 2026-12-15) → CONTRACTS revision 2.1

- An early `TIMEOUT` is ignored (rule 3).
- Stale events are rejected by `roundKey` and timestamp guards. Each round is scored exactly once, and this is enforced by invariants (rules 2 and 4).
- Close calls stay distinguishable before the reveal without hinting at the answer: ball clearance, tier-based framing that uses positions only, and no highlights.
- The 1,000-seed validation requirement is unchanged (rule 8).

## Track A · Codex · 2026-12-15

Rounds 1–3 use 200–500 cm, 4–6 use 75–199 cm, 7–8 use 25–74 cm and
9–10 use 0–24 cm. Exact level is onside. TEST0 through TEST999 yielded
5,008 offsides, 37 level calls and 398 own-half receivers across 10,000 rounds.

Correct answers earn 100, 150, 200 or 250 points by ascending tier.
Timed modes add Math.round(base × cap × remaining ms / window ms), with
50% in standard and 25% in relaxed before rounding. Practice awards base only.
Wrong answers and timeouts (including the exact deadline) earn zero.

C1–C6 complete on codex/engine. All 51 tests pass across nine files,
including the 14 unchanged engine tests. Lint and production build pass.
The property suite covers all four tiers and all three reference sources.
C7 remains pending separate authorization.
