# VAR Challenge

**You are the VAR.** Ten offside calls, frozen at the moment of the pass, measured to the centimeter.

VAR Challenge is a browser game about the hardest call in soccer. Each round the attack runs, the play freezes at the pass, and you decide: **onside or offside?** Then the VAR lines drop in and show you the exact distance.

It is built with React 19, strict TypeScript, Vite and the Canvas 2D API. Every round is generated deterministically from a seed, so a link plays the same ten calls in any supported browser.

![Decision screen on desktop](docs/screenshots/1440x900-03-decision.png)

| Magnified VAR review | Results | Phone |
|---|---|---|
| ![Magnified review of a 19 cm call](docs/screenshots/1440x900-07-magnified.png) | ![Results screen](docs/screenshots/1440x900-08-results.png) | ![Decision on a phone](docs/screenshots/390x844-03-decision.png) |

---

## How to play

1. **Pick a timing mode** and press **Start Challenge**.
   | Mode | Time per call | Speed bonus |
   |---|---|---|
   | Standard | 3 s | up to 50 % of the round's base points |
   | Relaxed | 10 s | up to 25 % |
   | Practice | untimed | none |
2. **Watch the run.** Blue attacks toward the goal on the right. The player with the white ring is receiving the pass.
3. **Make the call** when the play freezes: **Onside** or **Offside**.
   - Mouse or touch: the two large buttons.
   - Keyboard: `←` or `O` for onside, `→` or `F` for offside, `N` for the next round.
4. **Check the replay.** The offside line (orange) and the attacker line (blue) draw in, followed by the verdict, the exact distance, your points and a one-line explanation. Close calls open a **magnified view** automatically.
5. After ten rounds you get a **referee rank**, your stats and a round-by-round strip. From there you can play the same seed again, send a friend a challenge link, share a text summary, or download a 1200 × 630 results card.

Rounds get harder as you go:

| Rounds | Tier | Distance from the line |
|---|---|---|
| 1–3 | Easy | 2.00–5.00 m |
| 4–6 | Medium | 75–199 cm |
| 7–8 | Hard | 25–74 cm |
| 9–10 | Expert | 0–24 cm, including exactly level |

A correct call scores 100, 150, 200 or 250 points by tier, plus the speed bonus. A wrong call or a timeout scores 0.

---

## The offside rule as implemented

The rule engine (`src/engine/offside.ts`, written by hand and covered by 14 frozen tests) works in meters on a 105 × 68 m pitch, with the attack toward `x = 105`.

```
second-last defender = the defender with the second-largest x (goalkeeper included)
offside line         = max( x of second-last defender, x of ball, halfway line 52.5 )
offside              ⇔ attacker.x > offside line        (strictly greater: level is onside)
```

Taking the maximum covers the three ways the line can be set:

- **The second-last defender**: the usual case.
- **The ball**: a player cannot be offside if they are behind the ball.
- **The halfway line**: nobody is offside in their own half.

### Why integer centimeters

Comparing floats near "level" is unreliable: `72.1 - 72.0` is not exactly `0.1` in binary. So the generator works in **integer centimeters** and converts each coordinate to meters exactly once (`cm / 100`). The distance shown to you is `marginCm`, which is computed from those integers:

```
marginCm = round(attacker.x × 100) − round(offsideLine × 100)      > 0 ⇔ offside, 0 = level
```

The analysis layer checks this sign against the engine's verdict on every round, and any disagreement throws. A property test checks every invariant over 10,000 generated rounds.

### Determinism

`generateRound(seed, roundIndex)` depends only on its two arguments: the timing mode cannot reach the generator. Each round uses its own seeded PRNG stream. The generator picks the intended verdict and margin first, builds the formation, and then **confirms it with the engine**. If the engine disagrees, it retries deterministically, and it never nudges a position to force an outcome.

---

## Simulation assumptions and limitations

This is a teaching simulation, not a replica of the IFAB Laws of the Game.

- **Center points.** The engine measures between player *centers*. The real law uses the nearest part of the body that can legally score (the arms do not count). The review marks the measured centers with crosshairs and says so on screen.
- **Two dimensions, one instant.** Players are points on a flat pitch at the exact frame of the pass. There is no body shape, no height, and no frame-rate uncertainty of the kind real VAR systems have to manage.
- **Position only.** The game judges offside *position*. It does not model "involvement in active play", deflections, or restarts where offside does not apply (throw-ins, goal kicks, corners).
- **Fixed direction.** The attack always goes left to right.
- **Pre-call precision comes from the precision strip, not the pitch.** The pitch view keeps whole formations in frame, so a centimeter is worth very little there: about 0.06–0.10 px per cm, which puts an expert gap (0–24 cm) at 2 px or less. Hard and expert rounds therefore add a **precision strip** under the pitch. It shows three touching lanes on one shared horizontal scale, centered on the receiver:
  - defenders, all drawn identically
  - the receiver
  - the ball and the halfway line

  Each object has a center tick, so a 1 cm offset shows as a visible step between neighboring lanes. The strip uses positions only: no VAR lines, distances or verdict appear, and it never knows which object sets the line.

  | Screen | Strip scale | Window around the receiver |
  |---|---|---|
  | 1440 × 900 desktop | 4.42 px/cm | ±90 cm |
  | 1280 × 800 laptop | 3.52 px/cm | ±90 cm |
  | 390 px phone | 3.00 px/cm | ±56 cm |
  | 360 px phone | 3.00 px/cm | ±51 cm |

  Every expert margin fits in the window at every size, and so does every hard margin on desktop. **On phones the 3 px/cm floor narrows the window.** In about 36–46% of hard rounds (25–74 cm), the deciding defender or ball sits outside it and appears only as a name chip on the correct side. The side is still clear, but the distance is not drawn. After the call, the magnified review shows any gap at 100–300 px per meter. If a gap is still under 3 screen pixels, the view says so rather than implying visual precision.
- **Marker sizes are presentational.** On small screens, markers are drawn up to 1.5× larger, scaled about their own centers, and only when the closest approach of any two players leaves room. Near the passer the ball is drawn slightly smaller, so it does not cover the shirt number. No position ever changes.
- **Speed bonus.** Reaction time is measured from the freeze frame, so it includes display latency. Scores are comparable only within one timing mode, which is why every share link and share text names the mode.

---

## Architecture

```
src/ui/**          React components, hooks, framing, timelines, share   ← presentation only
   │  dispatches GameEvent, renders GameState
src/game/**        PRNG, seeds, generator, difficulty, analysis, scoring, stats, reducer
   │  calls
src/engine/**      offside rules: the single source of truth
src/types/**       domain models     src/utils/**   meters → canvas pixels
src/rendering/**   Canvas primitives (pitch, players, ball, VAR lines) + scene composition
```

- **One reducer.** `useReducer(gameReducer)` holds all game state. The UI only dispatches events: `START`, `APPROACH_COMPLETE`, `DECIDE`, `TIMEOUT`, `NEXT_ROUND`, `RESTART`, `RESET`. Rules, timing windows and scoring all live in `src/game`.
- **Stale events cannot leak.** Every timed event carries the `roundKey` that was current when it was scheduled. The reducer ignores mismatches, early timeouts and second answers, so each round is scored exactly once. The UI also cancels every animation frame and timer when the phase or the round changes.
- **The freeze is exact.** The approach animation eases each player from their generated start to their final position. Its last frame draws the generator's own objects, not interpolated copies, and `APPROACH_COMPLETE` is dispatched from that frame.
- **Canvas.** The hand-written draw functions always draw in a fixed 1050 × 680 "world". `scene.ts` sets one transform around them: the camera (from `framing.ts`) multiplied by `devicePixelRatio`, so lines stay sharp on high-DPI screens. Landscape screens show the full pitch, and portrait screens the attacking half, expanded to keep every player in frame. Play framing reads positions only, never the analysis, so the camera cannot hint at the answer.
- **The VAR reveal** reuses the unchanged `drawVARLines`, drawn through a growing clip region: the reference line, then the attacker line, then the gap (900 ms in total).
- **The magnified review** shows one or two horizontal strips with **one shared scale and x-mapping**. The receiver and the player who sets the line can be far apart vertically, yet the line runs straight through both strips and the gap is drawn to scale.

### Accessibility

- Keyboard play with visible focus.
- A polite live region announces every phase.
- Native `<dialog>`, which returns focus to its trigger on close.
- Radio-group mode selection.
- Symbols and text alongside every status color.
- WCAG AA contrast, with the ratios documented in `tokens.css`.
- Touch targets of at least 44 px.
- `prefers-reduced-motion`: rounds open on the freeze frame, and the verdict appears without animation.

---

## Getting started

Requirements: Node.js **22.22.2+** (22 line), **24.15+** or **26+**, plus npm. The floor comes from jsdom and Vitest (see `engines` in `package.json`), and CI uses Node 24.

### Browser support

The game needs a browser with CSS container queries, `:has()`, `svh` units, `<dialog>` and canvas `roundRect`:

| Browser | Minimum |
|---|---|
| Chrome / Edge | 108 |
| Safari (macOS and iOS) | 16 |
| Firefox | 121 |

**Tested:** Chromium only (Playwright, desktop 1280 × 800 and a 390 × 844 touch phone). Safari and Firefox meet the feature requirements, but they are not covered by automated tests.

Optional features degrade gracefully:
- Without the Web Share API, Share results copies to the clipboard.
- Without clipboard access, the page shows a message instead.
- A browser that cannot encode canvas images says that the card could not be created.

```bash
npm ci
npm run dev          # http://localhost:5173/var-challenge/
```

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server with hot reload |
| `npm run build` | Type-check (`tsc -b`) and production build into `dist/` |
| `npm run preview` | Serve the production build at `/var-challenge/` |
| `npm run lint` | ESLint (TypeScript, React Hooks) |
| `npm test` | Vitest: engine, game, rendering and UI tests |
| `npm run test:e2e` | Playwright against the production build (desktop and mobile Chromium) |
| `npm run screenshots` | Visual tour: every match state at 1440, 1280, 390 and 360 px wide |

Try a fixed match: `http://localhost:5173/var-challenge/?seed=LINES7&mode=standard`.

## Testing

| Suite | Environment | Covers |
|---|---|---|
| `src/engine/offside.test.ts` | node | the 14 original rule tests, unchanged |
| `src/game/*.test.ts` | node | PRNG, seeds, generator invariants over 10,000 rounds, analysis, scoring, stats, every reducer transition, stale and duplicate events |
| `src/rendering/*.test.ts` | node | a regression snapshot of the pitch drawing; no VAR color drawn before review; DPR transform; markers scaled about their centers |
| `src/ui/**/*.test.ts(x)` | node / jsdom | framing (no marker ever clipped, on phones included), the precision strip (scale floor, exact 1 cm and level cases, every reference and sign, defender neutrality), timelines, marker spacing, share text, and full matches through the real `App` with a fake clock: all modes, timeouts, keyboard, review-skip guards, restart, seeds, sharing, stale timers |
| `e2e/*.spec.ts` | Playwright | the TEST735 precision regression on real canvas pixels, full keyboard match checked against the engine, full touch match on a phone, canvas pixel scans for VAR colors before and after the call, reduced motion, seed reproducibility across sessions, clipboard and PNG sharing |

First-time Playwright setup: `npx playwright install chromium`.

## Deploying to GitHub Pages

The build is a static site served from `/var-challenge/` (see `vite.config.ts`).

`.github/workflows/deploy.yml` runs lint, unit tests, the production build and the Playwright suite. It runs:
- on every push to `main`
- on every pull request
- on manual runs (**Actions → CI and Pages → Run workflow**)

Pushes to other branches without a pull request run nothing. Runs on the same pull request cancel each other. Runs on `main` queue, so a deployment is never cut off.

**Deployment stays off until the repository owner turns it on:**

1. Push the repository to GitHub as `var-challenge`.
2. **Settings → Pages → Source:** GitHub Actions.
3. **Settings → Secrets and variables → Actions → Variables:** add `DEPLOY_PAGES` = `true`.

From then on, a push to `main` (or a manual run on `main`) is published to `https://<owner>.github.io/var-challenge/`, but only after every check in that run has passed. Pull requests are never deployed. Until `DEPLOY_PAGES` is set, the deploy job is skipped and only the checks run.

## Project structure

```
src/
  engine/      offside.ts + tests (rule source of truth), sampleScenario.ts
  types/       game.ts (Position, Player, Ball, Scenario, Decision)
  utils/       coordinates.ts (105 × 68 m ↔ 1050 × 680 px)
  game/        contracts.ts, rng, seed, difficulty, generator, analysis, scoring, stats, machine (+ tests)
  rendering/   drawPitch, drawPlayer, drawBall, drawVARLines, scene, drawReviewMarker (+ tests)
  ui/          App, components/, hooks/, canvas/ (framing, timeline, markers), share, resultsCard, styles/
e2e/           Playwright specs
engineering/   contracts, architecture, task board, status and handoff log
```

## Credits

The offside engine, domain types, coordinate system and original canvas primitives were written by hand by Jeshua Herrera. The game engine (`src/game`) and the interface were built on top of them, behind frozen shared contracts. See `engineering/` for the design record.
