# Atlanta Open-World Game: Build Plan for Claude Code

Working title: **Southside Run** (placeholder, rename anytime)
Starting point: `dockside-run.html` (the current single-file three.js game)
Rating target: **Mature 17+** (PG-13 cap lifted by Alan on 2026-12-14; CLAUDE.md has the current content rules, which win over the old PG-13 notes below)
Setting: a stylized, fictionalized **Atlanta**

---

## How to use this plan

1. Make a new folder, put `PLAN.md`, `CLAUDE.md` and `dockside-run.html` in it, and open it in Claude Code.
2. Work one phase at a time. Each phase has a prompt you can paste into Claude Code and a "done when" checklist.
3. Commit after every phase (`git commit`), so you can roll back if something breaks.
4. Play-test between phases. Tell Claude Code what feels off in plain words ("steering is twitchy", "too dark at night").

---

## Ground rules (also in CLAUDE.md)

### Inspired by GTA 6, not copied from it
Keep the genre and the feel: a modern open-world crime caper, satire of social media and city life, car chases, heists, a wanted system, radio in cars.

Do **not** use anything that belongs to Rockstar or the GTA series:
- No "Grand Theft Auto" or "GTA" in the title, logo or menus, and no imitation of its logo or loading-screen art style
- No GTA characters, names, story beats, dialogue, missions, or fictional places (Vice City, Leonida and so on)
- No GTA music, sound effects, UI icons, fonts, or map layouts
- All characters, story, brands, radio stations and ads are original

### PG-13 content rules
| Allowed | Not allowed |
|---|---|
| Stylized gunfights, car chases, crashes, explosions without bodies | Blood, gore, dismemberment, corpses that stay on screen |
| People are "knocked out", fall over, then get up or fade out | Killing animations, executions, torture |
| Mild language (damn, hell, crap) in subtitles | Strong profanity, slurs, hate speech |
| Satire of crime, money and fame | Sexual content, nudity, strip clubs |
| Bars and restaurants as scenery | Showing drug use or drug dealing as gameplay |
| Police chases and arrests | Rewards for hurting civilians (it should always cost you) |

### Real-world names
- Real neighborhoods, streets and landmarks can be **evoked**, but buildings are stylized stand-ins.
- No real company names, logos or sports team marks. Invent parody brands (see Phase 6).

---

## Phase 0: Turn the single file into a real project

**Prompt for Claude Code:**
> Read PLAN.md and CLAUDE.md. Convert dockside-run.html into a Vite + TypeScript + three.js project. Split it into modules: world/, vehicles/, characters/, combat/, police/, ui/, audio/, missions/. Keep the game playing exactly the same. Add a `npm run dev` command, an `npm run build` command, and a Playwright smoke test that loads the game, drives for 3 seconds and checks for console errors. Set up git and make the first commit.

**Done when:**
- [ ] `npm run dev` opens the same game in the browser
- [ ] The smoke test passes
- [ ] Code is split into folders, none over ~400 lines

---

## Phase 1: Build the Atlanta map

Replace the grid of identical blocks with districts that feel like Atlanta. Use a hand-drawn layout of streets (a road graph), not the real street map.

| District (stylized) | Feel | Gameplay use |
|---|---|---|
| Downtown | Dense towers, plazas, a big glass dome-roof stadium, convention halls | Heists, police HQ |
| Midtown | Tall residential and office towers, a big park with a lake | Upscale missions, races around the park loop |
| Old Fourth Ward / BeltLine | Converted warehouses, murals, food hall, a rail-trail for walking and scooters | Foot chases, side jobs |
| Little Five Points | Colorful low-rise shops, street art | Character hangouts |
| Buckhead | Mansions, high-end mall, winding roads with big trees | Luxury car thefts, final heist |
| West End / Southside | Older brick neighborhoods, auto shops, a rail yard | Player's home base, garage |
| The Connector | A wide elevated interstate cutting through the city, with on/off ramps | High-speed chases |
| Airport edge | Huge runways and cargo warehouses on the south edge | Late-game missions |

Signature Atlanta touches: lots of trees, hilly roads, a Peachtree-style main road that runs north to south through every district, overpasses, a rail transit line with stations, red clay along empty lots.

**Prompt for Claude Code:**
> Following PLAN.md Phase 1, replace the grid city with a district-based Atlanta map. Build a road graph (nodes and edges with lane counts) in data/roads.json, generate road meshes from it, and add an elevated highway with ramps. Make each district from the table use its own building styles, heights and tree density. Add gentle hills with a heightmap. Keep the minimap working from the road graph. Do not use real company names or logos.

**Done when:**
- [ ] You can drive from the Southside base to Buckhead using a main north-south road
- [ ] The elevated highway has working ramps
- [ ] Each district looks different from the others
- [ ] Traffic and police follow the new road graph

---

## Phase 2: Better graphics

The current game draws everything with code. The biggest jump comes from real 3D models and scanned textures.

### Free assets with game-friendly licenses (check each license before use)
| Need | Source | License |
|---|---|---|
| Road, brick, concrete, grass textures | Poly Haven, ambientCG | CC0 |
| Sky and lighting (HDRI) | Poly Haven | CC0 |
| City buildings, props, vehicles | Kenney, Quaternius | CC0 |
| Rigged characters with walk, run, idle | Quaternius character packs | CC0 |
| Extra animations | Mixamo | Free to use in games, check Adobe terms |

Keep a `CREDITS.md` and an `assets/LICENSES.md` listing every file, where it came from and its license.

### Graphics features, in order of impact
1. **Real HDRI sky and lighting** with tone mapping (already partly done)
2. **PBR textures** (color, normal, roughness) on roads, sidewalks and walls
3. **GLTF models** for buildings, cars and street props, compressed with Draco or Meshopt
4. **Day/night cycle**: sunrise, harsh noon, golden hour, night with lit windows and streetlights
5. **Weather**: Atlanta summer thunderstorms with rain, wet reflective roads, puddles, lightning
6. **Cascaded shadows** so shadows stay sharp near you and far away
7. **Post effects**: SSAO (contact shadows), bloom (have it), motion blur at speed, light film grain
8. **Level of detail and instancing** so far-away buildings and trees are cheap to draw
9. **Graphics menu**: Low / Medium / High / Ultra presets plus individual toggles

**Prompt for Claude Code:**
> Following PLAN.md Phase 2, add an asset loader for GLTF models and PBR textures, then download CC0 textures and an HDRI from Poly Haven and CC0 models from Kenney and Quaternius into assets/. Record each in assets/LICENSES.md. Replace the code-built buildings, cars and props with the models. Add a day/night cycle and a rain weather state with wet road reflections. Add LOD and instancing so the game holds 60 fps on a mid-range laptop at High. Add a graphics menu with presets.

**Done when:**
- [ ] Every asset has a license line in assets/LICENSES.md
- [ ] Day, night and rain all look good
- [ ] 60 fps on High on your laptop, 30+ fps on Low on a phone

---

## Phase 3: Characters

- Replace code-built people with **rigged 3D characters**: real walk, run, idle, sit, phone-talking animations.
- Enough variety that crowds don't repeat: body types, skin tones, hair, clothes, ages.
- **Original playable lead(s)**. Optionally two leads you can switch between, each with their own home, car and skills. Give them fresh names, looks and backstories that are clearly their own.
- Pedestrians react: step back from your car, film you on their phones when you cause a scene, run from gunfire, cheer at street races.
- PG-13 knockdowns: people stumble and fall, then fade out or get back up. No blood.

**Prompt for Claude Code:**
> Following PLAN.md Phase 3, swap the code-built people for rigged GLTF characters with an animation state machine (idle, walk, run, flee, knocked down, get up, phone). Build a randomizer for body, skin, hair and outfit. Add an original playable lead with their own look. Keep all PG-13 rules from CLAUDE.md.

---

## Phase 4: Driving, police and combat

- **Vehicles**: sedans, pickups, SUVs, sports cars, a bike, a box truck. Each with its own speed, weight and handling. Visible damage (dents, broken lights, smoke), no injured occupants.
- **Traffic AI**: follows lanes, signals, stops at lights, changes lanes, honks.
- **Wanted system** (1 to 5 stars): search zones, police losing sight of you, helicopters at 4 stars, roadblocks at 5. Body shops to change your car's color.
- **Combat**: keep it arcade style. Add cover (crouch behind cars and walls), a simple aim mode, melee shove. Police knock you out rather than kill you, which costs a hospital bill.
- **Civilians**: hurting civilians always raises heat and loses money or reputation. Never a reward.

---

## Phase 5: Missions and story

Original story, PG-13 tone: think heist comedy with stakes, not grim violence.

Example structure (replace with your own ideas):
1. **Arrival**: the lead starts with a beat-up car and a debt to pay off at a Southside garage
2. **Getting known**: delivery jobs, street races on the highway, repo jobs in Buckhead
3. **The crew**: recruit a driver, a hacker and a lookout through side missions
4. **The big score**: a multi-step heist downtown with setup missions (blueprints, getaway car, distraction)
5. **Fallout**: a double-cross and a final chase across the city

Systems: mission scripting from JSON files, checkpoints, cutscenes using the game camera with subtitles, a save/load system.

---

## Phase 6: City life and satire

This is a big part of the genre's feel. All of it original:
- **In-game phone**: map, contacts, missions, camera, and a fake social feed that reacts to what you do ("someone just jumped a car off the Connector 💀")
- **Radio stations**: original or royalty-free music only. Fake DJ talk and ads as subtitles or text-to-speech. Station ideas: Southern hip-hop, R&B, gospel, country, talk radio satire.
- **Parody brands**: fast-food chain, soda, phone company, bank, car brands, an influencer energy drink. Invent names and logos.
- **Billboards and ads** that rotate around the city
- **Events**: food trucks on the BeltLine, game-day traffic near the stadium, summer storms

---

## Phase 7: Polish, testing and sharing

- Playwright tests for: loading, driving, getting in and out of cars, wanted stars rising and dropping, saving and loading
- Frame-time budget checks on Low and High
- Controller support (Xbox and PlayStation pads)
- Accessibility: subtitles, remappable keys, color-blind friendly map markers, reduced motion option
- A title screen, settings and pause menu
- Deploy to Vercel or itch.io

---

## Honest limits

- A browser game built by one person with Claude Code can look good, but it won't match a studio game with hundreds of artists and a budget in the hundreds of millions.
- Real scanned or motion-captured characters cost money or time. CC0 packs get you a clean stylized look.
- If you later want truly console-level graphics, the same plan carries over to **Unreal Engine** or **Unity**, which Claude Code can also help with, using their free asset stores.

---

## Suggested order and rough effort

| Phase | What | Rough effort with Claude Code |
|---|---|---|
| 0 | Project setup | 1 session |
| 1 | Atlanta map | 3 to 5 sessions |
| 2 | Graphics | 4 to 6 sessions |
| 3 | Characters | 3 to 4 sessions |
| 4 | Driving, police, combat | 3 to 5 sessions |
| 5 | Missions and story | ongoing |
| 6 | City life and satire | ongoing |
| 7 | Polish and release | 2 to 3 sessions |

A "session" is a couple of hours of back and forth.
