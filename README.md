# Monsoon Grand Prix — rain-soaked street racing in Dhaka

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/itzalisha99/best-racing-game-20261202/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/itzalisha99/best-racing-game-20261202/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

**Monsoon Grand Prix** is a complete, original 2D top-down racing game that runs offline in a desktop browser from its own files — no libraries, no network, no build step. Race a wet street circuit through a rain-soaked Dhaka at dusk: three tracks, four cars, eight racers, one champion.

## The championship — 3 tracks, 4 cars, 8 racers

- **Hatirjheel Lakeside Loop** — fast and flowing. Sweeping bends around the lake; carry speed and trust the wet grip.
- **Old Town Hairpins** — tight and technical. Four hairpins in a row; brake early or meet the wall.
- **Buriganga Causeway Sprint** — long straights and one nasty chicane. Top speed matters — until it does not.
- **4 cars with different bodies and physics**: Mishuk Rocket (tiny tuk-tuk, leaps off the line), CNG Cruiser (honest everywhere), Dhanmondi Dart (fastest on the straight, loose in the wet), Gulshan Bruiser (slow to wake, glued to the road).
- **7 AI rivals** with rubber-banding, so the field stays close for a whole race. Championship points (25-18-15-12-10-8-6-4) across all three tracks decide the Monsoon Champion.

## What is in the race

- 3 laps per track, countdown start with red lights, lap counter, speed in km/h, live race position, best-lap time, minimap, race results.
- Wet-road driving: handbrake drifts with tyre smoke, puddles that slow you down, cyan boost strips, off-road drag.
- Rain, headlight beams, neon-lit city blocks, red-white kerbs on the bends, and a chequered finish line.
- Synthesized sound only (WebAudio): engine hum that follows your speed, skid, countdown beeps, boost whoosh. No audio files.

## How to play

Open `game/index.html` in desktop Chrome (or run `node serve.ts` and open http://localhost:8080). Click a car card (or press 1–4), then START RACE.

- **Drive:** Arrow keys or WASD — up accelerates, down brakes, left/right steer.
- **Handbrake / drift:** Space.
- **Pause:** P. **Restart race:** R. **Mute:** M.

## How it is built

Vanilla JavaScript and canvas, split into files with one job each under `game/src/`: `config.js` (tuning, cars, points), `random.js` (seeded random), `tracks.js` (the three circuits and the road geometry), `physics.js` (car movement, drift, lap counting), `ai.js` (the rival drivers and rubber-banding), `render.js` (the city, the road, the cars, rain and particles), `hud.js` (HUD, menus, results, championship), `audio.js` (WebAudio synth), `input.js` (keyboard and mouse), `shots.js` (deterministic staged screenshots and the self-test), `main.js` (the race loop and screens).

`main.ts` at the repository root hands the game in: it copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the kit's `vendor/makefun-game.ts`. Screenshots are real renders of the game's own code, staged deterministically with `?shot=` scenes (`shots.json` lists them); `?selftest=1` runs the in-page play-test.

## Entry

Built for the make.fun bounty **"Make the best racing game"** (`best-racing-game-20261202-2000`), $100 pot, 50 paid places.
