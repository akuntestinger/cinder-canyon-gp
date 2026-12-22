# Cinder Canyon GP

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![make.fun rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/akuntestinger/cinder-canyon-gp/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard)
[![make.fun reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/akuntestinger/cinder-canyon-gp/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600)

A golden-hour desert-canyon kart racer in the browser. Eight karts, three laps,
one sunset circuit: drift the Serpentine to charge a boost, grab glowing item
crates (Sun Pepper boost, homing Dust Devil, dropped Tumbleweed, Mirage
Shield), and cut the signed dry-riverbed shortcut if you dare. Start 8th on
the grid under the CINDER CANYON GP gantry and cross the chequered line first.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). No network requests, no build step, no assets — every kart, mesa,
cactus and sound is drawn or synthesised in code.

- **WASD / Arrow keys** — accelerate, brake, steer
- **Space / Shift** — drift (sparks charge blue → gold → pink; release to boost)
- **E / F / Click** — use your item
- **R** — restart · **P / Esc** — pause · **M** — mute
- Hold **W** through the countdown and release on GO for a rocket start.

Trailing racers roll stronger comeback items; the leader mostly gets defence.
A hit spins a kart exactly once, then it flashes invulnerable.

## Structure

- `game/src/track.js` — the circuit: curves, hills, kerbs, scenery, crates, shortcut
- `game/src/race.js` — grid, countdown, kart physics and drift, AI rivals, laps
- `game/src/items.js` — comeback-weighted rolls, the four powers, hazards
- `game/src/render.js` — pseudo-3D road, sunset sky, HUD and minimap
- `game/src/karts.js` — vector karts, item crates, dust devils, tumbleweeds
- `game/src/input.js` / `audio.js` / `main.js` — controls, procedural sound, loop
- `main.ts` — hands `game/` + `screenshots/` in with a dossier (Node 22)

MIT licensed. Original idea, art, names and sounds.
