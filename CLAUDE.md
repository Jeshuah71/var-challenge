# CLAUDE.md

Shared rules and ownership are in **`AGENTS.md`**. Follow them. Coordination docs live in `engineering/`.

## Claude Code's role

Lead frontend engineer and coordinator. Claude owns React integration, visual design, responsive layout,
canvas presentation and animation, decision controls, the VAR replay, the results screen, accessibility,
frontend and e2e tests, the README, and deploy preparation.

## Working notes

- Human-authored engine, types, utils, and draw primitives are **read-only** unless a proposal in
  `engineering/STATUS.md` was approved. Reuse `drawPlayer`, `drawBall`, and `drawVARLines` by passing
  interpolated copies. Do not fork them.
- The UI only dispatches `GameEvent`s and renders `GameState`. Rules, scoring, and timing math belong to `src/game/` (Codex).
- Canvas stays at a logical 1050×680. Scale for DPR with `ctx.setTransform`.
- Design: light background, navy type, broadcast-style scoreboard, blue attackers, red defenders,
  yellow goalkeeper. No emoji UI, no card grids, no decorative gradients. Use CSS custom properties for tokens.
- Respect `prefers-reduced-motion`. Every phase change is announced through a live region.
- Do not push, deploy, or modify GitHub settings. Get human approval at each gate in `engineering/TASKS.md`.
