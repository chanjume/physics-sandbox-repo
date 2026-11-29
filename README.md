# TIMBERFALL — Bridge & Boom Sandbox

[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/chanjume/physics-sandbox-repo/rank.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/chanjume/physics-sandbox-repo/reward.svg)](https://make.fun/c/best-physics-sandbox-game-20261129-0300)

A 2D physics sandbox game for the [make.fun best physics sandbox game bounty](https://make.fun/c/best-physics-sandbox-game-20261129-0300). Build bridges from wood, steel and cable, drive a truck across the gap, topple a crate tower with bombs, or just blow things up in the free sandbox. Everything is original: a hand-rolled Verlet physics engine (gravity, breakable joints, cables, wheels, explosions), hand-drawn canvas art, and synthesized WebAudio sounds — no libraries, no network requests, no copied assets.

## How to play

Serve `game/` with any static server (or `node serve.ts`) and open `game/index.html` in desktop Chrome.

- **Build**: pick a part in the toolbar (keys 1–0), drag between joints and anchor bolts to lay beams, click to drop balls, crates, wheels, motors and bombs. Beams cost budget; stressed beams blush red before they snap.
- **Drive**: press Space (or the Drive button) — physics goes live and the truck rolls. Get it to the green flag to score.
- **Break**: bombs tick, then blast everything nearby apart. The Grab hand shoves loose pieces; the Eraser removes them.

Levels: **Creek Crossing** (bridge a creek), **Canyon Run** (a wide gap that needs steel and cables), **Tower Topple** (knock the crate tower below the red line), and a **Free Sandbox** with no budget and no goal.

## Layout

- `game/index.html` + `game/style.css` — the page, HUD and toolbar.
- `game/src/physics.js` — the Verlet engine: points, breakable constraints, ground and circle collision, explosions.
- `game/src/parts.js` — the buildable parts catalog and their builders.
- `game/src/levels.js` — the four levels: terrain, anchors, budgets, goals.
- `game/src/render.js` — canvas drawing: sky, terrain, stressed beams, truck, particles.
- `game/src/audio.js` — synthesized WebAudio sounds (no audio files).
- `game/src/input.js` — mouse + keyboard building controls.
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=cover|build|drive|boom`).
- `game/src/main.js` — game state, scoring, toolbar, HUD, main loop.
- `main.ts` — the make.fun entrypoint: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`.
- `screenshots/` — four real renders of the game, taken in headless Chrome.

## License

MIT — see [LICENSE](LICENSE).
