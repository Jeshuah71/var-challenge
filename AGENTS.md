# AGENTS.md — VAR Challenge

Instructions for Codex and any other coding agent. Claude Code reads `CLAUDE.md`, which points here.

## Project

VAR Challenge: a 10-round offside-decision game. React 19, strict TypeScript, Vite, Canvas, Vitest, Playwright.
It is a static site for GitHub Pages: no backend, no auth, no paid services.

## Commands

```bash
npm test          # vitest run
npm run lint      # eslint
npm run build     # tsc -b && vite build
```

## Ownership

| Area | Owner | Others may |
|---|---|---|
| `src/types/game.ts`, `src/engine/offside.ts`, `src/engine/offside.test.ts` (14 tests, frozen), `src/engine/sampleScenario.ts`, `src/utils/coordinates.ts` | **Human (Jeshua Herrera)** | read and call only; propose changes in `engineering/STATUS.md` |
| `src/rendering/drawPlayer.ts`, `drawBall.ts`, `drawVARLines.ts`, `drawPitch.ts` | **Human** | read and call only. `drawPitch.ts` is created by Claude as a verbatim move (P1) |
| `src/components/SoccerField.tsx` | **Human** | Claude removes it only after `GameCanvas` replaces it, with approval |
| Approved one-time edits to human files: P1 (pitch move), P2 (`export HALFWAY_LINE`) | Applied by **Claude** in T1 | no other edits |
| `src/game/**` except `contracts.ts`: RNG, seeds, generator, difficulty, analysis, scoring, stats, state machine, timing, and their tests | **Codex** | read |
| `src/game/contracts.ts` | **Shared, frozen after T1** | change only with a HANDOFF entry plus agreement from the other agent and the human |
| `src/ui/**` (components, hooks, framing, share, styles), `src/main.tsx`, `src/App.tsx`, `src/index.css`, new `src/rendering/scene.ts` and `drawReviewMarker.ts`, `e2e/**`, UI tests | **Claude Code** | Codex reviews read-only (C7) |
| `index.html`, `vite.config.ts`, `tsconfig*.json`, `eslint.config.js`, `package.json`, lockfile, README, `.github/workflows/*` | **Claude Code** | request changes via HANDOFF |
| `engineering/*.md` | Everyone; update your own sections | — |

## Rules

1. Read `engineering/STATUS.md`, `CONTRACTS.md`, and the latest `HANDOFF.md` entry before working.
2. Stay inside your files. Need something elsewhere? Write a HANDOFF request.
3. The human offside engine is the source of truth. Never reimplement or "fix" it silently.
4. Keep logic out of rendering: no game rules in `src/ui/**` and no DOM in `src/game/**`.
5. No `any`, no unsafe `as` casts, no lint disables, no skipped or weakened tests, and no new runtime dependencies without approval.
6. Comment the *why* of complex logic. Do not narrate obvious code.
7. Make small Conventional Commits on your own branch. Never push, deploy, or change GitHub settings.
8. Before you finish, run test + lint + build. Update `TASKS.md` and `STATUS.md`, and add a HANDOFF entry.
