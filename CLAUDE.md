# Project rules for Claude Code

This is an original open-world driving game set in a stylized Atlanta, built with three.js for the browser. See PLAN.md for the roadmap. Work one phase at a time and commit after each.

## Content rating: Mature (17+)
Alan lifted the PG-13 cap on 2026-12-14. Treat it as a mature-rated crime game, but aim for what improves the game, not shock.
- Allowed: gunfights where people go down and stay down, blood splats on the ground that fade, strong language in dialogue, darker story beats (betrayal, threats, guns drawn).
- Still not allowed: gore or dismemberment, torture or executions, slurs or hate speech, sexual content or nudity, drug dealing as gameplay.
- Bodies and blood are cleared away after a while so the street never fills up.
- Hurting civilians always costs the player (heat, money or reputation). Never reward it.
- The start screen shows a Mature 17+ notice, because the test link is public.

## Originality
- Inspired by the open-world crime genre, but never copy Grand Theft Auto or any Rockstar game.
- No GTA name, logo, logo style, characters, story, dialogue, missions, places, music, sounds, fonts or UI.
- No real brand names or logos, and no real sports team marks. Use invented parody brands.
- Real Atlanta neighborhoods and landmarks may be evoked with stylized stand-in buildings.

## Assets
- Only use assets with licenses that allow use in a game (prefer CC0: Poly Haven, ambientCG, Kenney, Quaternius).
- Record every downloaded asset in assets/LICENSES.md with file name, source URL and license.
- Ask before downloading anything over 50 MB.

## Code
- TypeScript, Vite, three.js. Keep modules under about 400 lines.
- Keep 60 fps on High on a mid-range laptop and 30+ fps on Low on a phone.
- Run the Playwright smoke test before every commit.
