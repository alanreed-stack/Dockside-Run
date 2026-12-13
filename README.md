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
npm run shots        # after a build: screenshots of noon, evening, night and rain into shots/
```

## Layout

| Folder | What lives there |
|---|---|
| `src/core/` | Renderer, sky and lights, day/night cycle, weather, settings and presets, post-processing, level of detail, asset loader |
| `src/world/` | Road graph, terrain hills, districts, lot planning, buildings, roads and highway meshes, landmarks, props, collision |
| `src/vehicles/` | Car physics, AI traffic, car model, skid marks |
| `src/characters/` | Pedestrians, walking on foot, person model |
| `src/combat/` | Weapons, shooting, pickups, and their visuals |
| `src/police/` | Heat, police chase AI, busted, respray garage |
| `src/missions/` | Courier jobs and the job marker |
| `src/ui/` | HUD, minimap, input, graphics menu, styles |
| `src/audio/` | Synth sound effects |
| `src/game.ts`, `src/render.ts`, `src/main.ts` | Round reset and update step, per-frame drawing, startup |
| `assets/` | Downloaded art (served as Vite's public folder), `manifest.json` listing what to load, `LICENSES.md` |
| `data/` | `roads.json` (road graph: nodes, edges with lane counts) and `districts.json` (district seeds, zones, highway settings) |
| `scripts/` | `make-roads.mjs` (road graph generator), `shots.mjs` (look screenshots) |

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

## Graphics (Phase 2)

three.js 0.187. The **Graphics** button opens the menu: Low, Medium, High and Ultra presets, or set shadows, draw distance,
resolution, crowds, bloom, ambient occlusion, speed blur and film grain one by one. Phones start on Low. Settings are saved in the browser.

- **Day and night**: one game hour per real minute, starting at 5:30 pm. Windows, shopfronts, street lamps and headlights come on at dusk,
  lamps throw light pools on the road and your car lights the street ahead. The menu can fix the time to morning, noon, evening or night.
- **Weather**: dry spells and storms take turns. Rain brings streaks, an overcast sky, closer fog, thunder and lightning, and wet roads
  that darken, gloss up and form puddles. On wet roads the lamp light stretches into reflections. The menu can fix it to clear or rain.
- **Level of detail**: people beyond 14 m and cars beyond 26 m switch to baked copies with one mesh per material.
- **Downloaded art**: `src/core/assets.ts` loads glTF models (Draco or meshopt), PBR texture sets and HDR skies listed in
  `assets/manifest.json`. Anything missing falls back to the look drawn in code. In use now (all CC0, see `assets/LICENSES.md`):
  a Poly Haven sky for daytime reflections, Poly Haven asphalt and sidewalk textures, ambientCG photo facades with lit night
  windows on building styles 0-6, and Poly Haven street lamps, hydrants, benches, trash cans and utility boxes.
  Street props show as models within about 1 km of the camera and as the cheap code shapes beyond (`src/world/prop-models.ts`).
  Cars still use the code-drawn body until car models are listed under `models.cars`.
