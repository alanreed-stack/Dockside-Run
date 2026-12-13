# Dockside Run

Open-world arcade driving game in three.js, being turned into a stylized Atlanta (see PLAN.md and CLAUDE.md).

## Run it

```bash
npm install
npx playwright install chromium   # once, for the smoke test
npm run dev          # opens the game at http://localhost:5173
npm run build        # type-checks and builds to dist/
npm run preview      # serves the built game at http://localhost:4173
npm run test:smoke   # builds, loads the game, drives 3 s, fails on console errors
```

## Layout

| Folder | What lives there |
|---|---|
| `src/core/` | Renderer, scene and lighting, shared materials, post-processing and the graphics toggle |
| `src/world/` | City layout and collision, buildings, road paint, traffic lights, props |
| `src/vehicles/` | Car physics, AI traffic, car model, skid marks |
| `src/characters/` | Pedestrians, walking on foot, person model |
| `src/combat/` | Weapons, shooting, pickups, and their visuals |
| `src/police/` | Heat, police chase AI, busted, respray garage |
| `src/missions/` | Courier jobs and the job marker |
| `src/ui/` | HUD, minimap, input, styles |
| `src/audio/` | Synth sound effects |
| `src/game.ts`, `src/render.ts`, `src/main.ts` | Round reset and update step, per-frame drawing, startup |

`reference/dockside-run.html` is the original single-file version, kept for comparison.

three.js is pinned at r128 to match the original exactly. Upgrading it belongs to Phase 2 (graphics).
