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
npm run roads        # regenerates data/roads.json from scripts/make-roads.mjs
```

## Layout

| Folder | What lives there |
|---|---|
| `src/core/` | Renderer, scene and lighting, shared materials, post-processing and the graphics toggle |
| `src/world/` | Road graph, terrain hills, districts, lot planning, buildings, roads and highway meshes, landmarks, props, collision |
| `src/vehicles/` | Car physics, AI traffic, car model, skid marks |
| `src/characters/` | Pedestrians, walking on foot, person model |
| `src/combat/` | Weapons, shooting, pickups, and their visuals |
| `src/police/` | Heat, police chase AI, busted, respray garage |
| `src/missions/` | Courier jobs and the job marker |
| `src/ui/` | HUD, minimap, input, styles |
| `src/audio/` | Synth sound effects |
| `src/game.ts`, `src/render.ts`, `src/main.ts` | Round reset and update step, per-frame drawing, startup |

| `data/` | `roads.json` (road graph: nodes, edges with lane counts) and `districts.json` (district seeds, zones, highway settings) |
| `scripts/` | `make-roads.mjs`, the generator for the road graph |

## The map (Phase 1)

A stylized Atlanta, about 4.4 km east to west and 7.6 km north to south in game units. North is up on the minimap.

- **Buckhead** (north): winding tree-lined roads, big houses, a mall.
- **Midtown**: tall towers and a park with a lake (the park loop is a good race lap).
- **Downtown**: the tallest towers, a glass-domed stadium, convention halls, plazas.
- **Old Fourth Ward**: brick warehouses with murals and the rail-trail (walk only).
- **Little Five Points**: low, brightly painted shops.
- **West End / Southside**: brick blocks, red-clay lots, the rail yard and the respray garage, where you start.
- **Airport edge** (south): runways and cargo warehouses.
- **The main avenue** runs north to south through every district. **The Connector** is the elevated highway east of it, with ramps at both ends and four on the west side.

`reference/dockside-run.html` is the original single-file version, kept for comparison.

three.js is pinned at r128 to match the original exactly. Upgrading it belongs to Phase 2 (graphics).
