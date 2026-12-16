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
| D4 | Canvas not DPR-aware | **Resolved** in U2 (`GameCanvas` backing store = CSS px × DPR, `scene.ts` transform) |
| D5 | Pitch functions private to `SoccerField.tsx` | **Resolved** in T1c (`drawPitch.ts`) |
| D6 | `HALFWAY_LINE` not exported | **Resolved** in T1d |
| D7 | Template README, `<title>` | **Resolved** in U9 |
| D8 | No `vite base` for Pages | **Resolved** (`base: '/var-challenge/'`) |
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

## Track B · Claude Code · 2026-12-15

**U1–U2 complete on `claude/ui`.** Waiting for human visual approval before U3.

Integrated directly with the merged engine: `useReducer(gameReducer)`, seeded from
`?seed=&mode=` through `normalizeSeed`/`parseTimingMode`, with a `createSeed(Math.random)` fallback.
No fixture, mock reducer or duplicated rule exists. The human and Codex files are unchanged
(`git diff main` on `src/engine`, `src/types`, `src/utils`, the four draw primitives and `src/game` is empty).

| Area | Files |
|---|---|
| Tokens and styles | `src/ui/styles/tokens.css`, `src/ui/styles/app.css` |
| Shell | `src/ui/App.tsx`, `components/Header.tsx`, `Logo.tsx`, `HowToPlay.tsx` (native `<dialog>`) |
| Game information | `components/Scoreboard.tsx` (round, difficulty, score, streak, segmented clock), `PitchCaption.tsx` (legend, attacking direction) |
| Controls | `components/ActionArea.tsx` (start, ONSIDE/OFFSIDE, provisional review and results) |
| Canvas | `components/GameCanvas.tsx`, `src/rendering/scene.ts`, `src/ui/canvas/framing.ts` |
| Hooks | `useGame`, `useDecisionClock` (asks `getRemainingMs` each frame and dispatches `TIMEOUT`), `useApproach` (provisional), `useElementSize`, `useDevicePixelRatio` |
| Display helpers | `src/ui/selectors.ts`: formatting and the live-region text only |

**Validation:** `npm test` 73/73 (51 existing + 22 new UI tests in `framing.test.ts` and `selectors.test.ts`),
`npm run lint` clean, `npm run build` clean. Original engine test SHA-256 is unchanged (`9104901f…89f7`).

**Visual check:** headless Chromium at 1440×900, 1280×800, 390×844 (3×), 360×800 (2×), plus 390×664
(mobile Safari with its toolbars showing). Every size has no horizontal overflow, no overlapping blocks,
no button under 44 px and no clipped text. The decision buttons stay above the fold at every size.
A property test projects every player from 1,000 rounds into a 360 px portrait canvas and asserts that no marker is clipped.

**Provisional until later tasks** (each is marked `PROVISIONAL` in code):
- U3: `useApproach` completes the approach on the next frame. There is no animation yet.
- U4: ONSIDE/OFFSIDE work by mouse, touch and Tab+Enter. Arrow and O/F shortcuts and the timing-mode selector are not built yet.
- U5: the review shows the human `drawVARLines`, the verdict and the distance (from `marginCm`) with no animation.
- U6: the results strip shows the headline stats with Replay seed and New match.

**Known limitations:**
- The ball overlaps the passer's shirt number. The generator places the passer 1–2 m behind the ball
  (CONTRACTS `RoundSetup.passer`), and the marker radius (1.6 m) plus the ball radius (0.8 m) is larger than that.
  The UI keeps the ball on top because it can be the offside reference. A gap of 2.5 m or more would fix it,
  but that is a contract change and needs a human decision.
- `framePlay` does not tighten hard/expert rounds yet. The contract makes this optional.
- `frameReview` (magnified review) is part of U5b.
- `src/components/SoccerField.tsx` is no longer rendered. It is kept until the human approves removing it.
- Typography uses the system font stack. A self-hosted display face would need approval.

## Track B · Claude Code · 2026-12-15 (U3–U9)

**U1–U9 complete on `claude/ui`.** Stopped for the independent Codex review (C7). Nothing has been pushed, merged or deployed.

Approved refinements were applied first:
- Start screen: "You are the VAR.", a mode-aware tagline, three timing modes, Start Challenge.
- Player visibility: markers enlarged about their exact centers where spacing allows.
- The ball no longer covers the passer's number.
- `SoccerField.tsx` removed (verified that no imports remained).

No contract, engine or Codex file was changed. `git diff main -- src/engine src/types src/utils src/game src/rendering/drawPitch.ts src/rendering/drawPlayer.ts src/rendering/drawBall.ts src/rendering/drawVARLines.ts` is empty.

| Task | Where |
|---|---|
| U3 approach | `ui/canvas/timeline.ts`, `ui/components/GameCanvas.tsx` (one rAF loop; `APPROACH_COMPLETE` from the frame that draws the exact scenario objects) |
| U4 play | `StartScreen.tsx`, `ActionArea.tsx`, `hooks/useKeyboardControls.ts`, `hooks/useDecisionClock.ts` |
| U5 reveal | `rendering/scene.ts` (unchanged `drawVARLines` through a growing clip), `hooks/useReviewSequence.ts`, `selectors.explainResult` |
| U5b magnified | `ui/canvas/framing.layoutReview` (aligned strips), `rendering/drawReviewMarker.ts` (O2–O4) |
| U6 results | `ResultsScreen.tsx`, `share.ts`, `resultsCard.ts` (1200 × 630 PNG) |
| U7 a11y | dialog focus restore, focus after restart, live region per phase, reduced motion, contrast, ≥ 44 px targets |
| U8 tests | `App.test.tsx` (jsdom + fake clock), `scene.test.ts`, `pitch.regression.test.ts`, `e2e/*.spec.ts` |
| U9 release | `README.md`, `index.html` meta, `vite base '/var-challenge/'`, `.github/workflows/deploy.yml` (deploy gated by `vars.DEPLOY_PAGES`) |

**Validation (final):** lint clean · `npm test` 133/133 (51 engine/game + 82 UI/rendering) · build clean ·
Playwright 21 passed, 5 skipped by design (keyboard-only on desktop, touch-only on mobile) · original engine test SHA-256 unchanged.

**Visual review:** the production preview was captured at 1440×900, 1280×800, 390×844 and 360×800, in nine states each. Defects found and fixed during the review:
- clipped review panels at 1280 and on phones
- muddy gap tint in the magnified view
- label collisions in the magnified view
- wrapped results buttons

**Known limitations** (also in the README):
- Expert margins (0–24 cm) are about 2 px or less in the play view, so they cannot be judged visually before the call. They become visible in the magnified review.
- The model is center-point and position-only (no body parts, no active-play rules).
- Gaps under 3 px in the magnified view are flagged rather than drawn as if they were precise.
- The current streak is derived in the UI (`selectors.currentStreak`), using the same reset rule as `computeStats`.
- The template leftovers `src/assets/hero.png`, `src/assets/vite.svg` and `public/icons.svg` are unused. Ownership is unclear, so they were left in place.

Defects D7 and D8 are resolved (README, title and meta; `vite base`).

## Track B · Claude Code · 2026-12-16 (C7 corrections)

Codex's C7 verdict was CHANGES REQUIRED, with 11 findings (3 release blockers). All 11 are addressed on `claude/ui`, starting from 1d9547a.
The full C7 report was not included in the handoff. Findings C7-04 to C7-11 are numbered in the order the human listed them.

| # | Finding | Resolution | Commit |
|---|---|---|---|
| C7-01 | Expert calls not judgeable before the answer | Precision strip in hard/expert rounds: shared integer-cm mapping, ≥ 3 px/cm, positions only, neutral defenders, no lines, distances or verdicts. TEST735 r9 (+1 cm, halfway) and r10 (level) are verified in unit tests and on real canvas pixels | c0bfecc |
| C7-02 | No per-tier stats on results | Easy/Medium/Hard/Expert correct/total from `computeStats().byDifficulty` | 256cd2b |
| C7-03 | UI re-derived the verdict from `marginCm` | All wording reads `RoundAnalysis.correctDecision`. Tests feed contradictory analyses | efcab01 |
| C7-04 | Halfway-line explanation inaccurate | Names the second-last defender and the ball (not "the defenders") | b403aeb |
| C7-05 | Enter could skip reviews | Next ignores auto-repeat and has a 400 ms guard. Shortcuts go through the button | 452af78 |
| C7-06 | Weak mobile e2e coverage | Every journey runs on mobile: a full touch match, sharing, Play again, and portrait pitch probes | b9150a7 |
| C7-07 | Practice rules promised a speed bonus | Mode-aware rules | 73ed516 |
| C7-08 | Inaccurate browser and Node claims | Browser minimums and tested scope documented. `engines` set to ^22.22.2 \|\| ^24.15.0 \|\| >=26 | 69daabe |
| C7-09 | Unsafe test-helper assertions | Strict getters, throwing e2e helpers, an allowlisted fake 2D context, no setup cast | caa991f |
| C7-10 | Unused template assets | Removed `src/assets/*` and `public/icons.svg` | e6dd054 |
| C7-11 | Deployment docs inaccurate | Exact triggers and deploy conditions. Runs on main no longer cancel each other | 801f691 |

**Precision strip (measured):**

| Screen | Scale | Window around the receiver |
|---|---|---|
| 1440 × 900 | 4.42 px/cm | ±90 cm |
| 1280 × 800 | 3.52 px/cm | ±90 cm |
| 390 × 844 | 3.00 px/cm | ±56 cm |
| 360 × 800 | 3.00 px/cm | ±51 cm |

Every expert margin falls inside the window at every size. **Limitation:** on phones the deciding object of a hard round (25–74 cm) is off-window in about 36–46% of rounds. It is then shown only as a name chip on the correct side.

**Protected files:** `src/engine`, `src/types`, `src/utils`, `src/game` (contracts included) and the four human draw primitives are unchanged against `main`. The original engine test SHA-256 is unchanged.
