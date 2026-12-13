# Project rules for Claude Code

This is an original open-world driving game set in a stylized Atlanta, built with three.js for the browser. See PLAN.md for the roadmap. Work one phase at a time and commit after each.

## Content rating: PG-13
- No blood, gore, dismemberment or lingering bodies. People get knocked out, fall, then fade out or get up.
- No sexual content or nudity. No strip clubs.
- No depicted drug use or drug dealing as gameplay.
- Mild language only (damn, hell, crap). No slurs or strong profanity.
- Hurting civilians always costs the player (heat, money or reputation). Never reward it.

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
