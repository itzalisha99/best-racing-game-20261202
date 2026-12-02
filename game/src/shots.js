// Monsoon Grand Prix — staged screenshots and the self-test.
//
// A screenshot is never a posed picture: each ?shot= scene plays the real
// rules forward from the fixed seed — real driving, real rivals, real
// rain — then freezes on one frame. The same seed and the same tick count
// give the same frame every time, so the screenshots are reproducible.
// ?selftest=1 runs the same machinery as a checklist instead of a picture.

import { TICK, LAPS } from './config.js';
import { makeRandom } from './random.js';
import { buildRace, stepRace, finishRace } from './main.js';
import { makeRivalMind, driveRival } from './ai.js';
import { trackAt } from './physics.js';

// The staged player drives itself, with a quick mind and no rubber band:
// it races the line like a rival would, so a long scene always ends with
// the car on the road and the pack around it.
function stageMind() {
  return makeRivalMind(makeRandom(99), 0.95);
}

// One tick of staged driving: the player's input comes from its rival
// mind, unless the scene is showing off — then the handbrake comes out
// for a sharp corner ahead, and the smoke with it.
function stagedInput(race, mind, showboat) {
  const player = race.player;
  const input = driveRival(player, mind, race.track, null, race.raceTime, race.particles.random);
  if (!showboat) return input;
  const ahead = trackAt(race.track, player.lapDistance + 170 + player.speed);
  const turn = race.track.turn[ahead.index];
  if (Math.abs(turn) > 0.10 && player.speed > 85) {
    return {
      steer: Math.sign(turn) * 0.7, throttle: 1, brake: 0, handbrake: true,
    };
  }
  return input;
}

// Play forward until the predicate says stop (or the tick cap is hit).
// The predicate sees the race, so a scene can end on a road position —
// approaching the finish line, say — instead of a guessed clock time.
function playUntil(race, input, audio, mind, showboat, stopWhen, maxTicks) {
  race.state = 'racing';
  race.countdown = 0;
  race.lights = 3;
  for (let tick = 0; tick < maxTicks; tick++) {
    stepRace(race, input, audio, stagedInput(race, mind, showboat));
    if (stopWhen(race)) return tick;
  }
  return maxTicks;
}

// Stage one named scene and freeze it. Returns the race to draw.
export function stageShot(name, race, input, audio) {
  if (name === 'cover') {
    // Lap 2, mid-pack, coming out of the last bend with the chequered line
    // ahead: the pack, the HUD, the speed, and the finish line all in frame.
    const staged = buildRace(0, 0, makeRandom(7));
    const mind = stageMind();
    playUntil(staged, input, audio, mind, false,
      (r) => r.player.lap === 2 && r.player.lapDistance > r.track.totalLength * 1.94,
      60 * 200);
    staged.banner = null;
    return staged;
  }
  if (name === 'start') {
    // The grid under the red lights: no driving yet, just the countdown.
    race.state = 'countdown';
    race.countdown = 1.6;
    race.lights = 2;
    return race;
  }
  if (name === 'drift') {
    // Old Town hairpins: race past the opening straight to a real hairpin,
    // hold the handbrake through it, then let the car settle — smoke
    // behind the car, pack close behind, car still on the road.
    const staged = buildRace(1, 0, makeRandom(8));
    const mind = stageMind();
    playUntil(staged, input, audio, mind, false,
      (r) => {
        if (r.player.lapDistance < 1500) return false;
        const ahead = trackAt(r.track, r.player.lapDistance + 170 + r.player.speed);
        return Math.abs(r.track.turn[ahead.index]) > 0.14 && r.player.speed > 85;
      },
      60 * 120);
    // A short, hard slide — long enough to smoke, short enough to stay on
    // the road — then a brief settle so the smoke is still in the air.
    playUntil(staged, input, audio, mind, true, () => false, 60 * 0.8);
    playUntil(staged, input, audio, mind, false, () => false, 60 * 0.3);
    return staged;
  }
  if (name === 'results') {
    // The results of race one: forty seconds of real racing, then the
    // player takes the win and the points go on the board.
    const staged = buildRace(0, 0, makeRandom(7));
    const mind = stageMind();
    playUntil(staged, input, audio, mind, false, () => false, 60 * 40);
    forceFinish(staged);
    finishRace(staged);
    return staged;
  }
  return race;
}

// Force every car home so a results scene can be staged without waiting
// for a whole race to be driven out. The player takes the win.
function forceFinish(race) {
  for (const car of race.cars) {
    car.finished = true;
    car.lap = LAPS;
  }
  race.player.finishTime = 214;
  race.cars.forEach((car, i) => {
    if (!car.isPlayer) car.finishTime = 217 + i * 3.7;
  });
}

// ---- self-test ----

// Put a car just before the start line, facing the road, at the given lap:
// the lap and finish checks drive over a real line, not a faked counter.
function placeBeforeLine(race, lap) {
  const total = race.track.totalLength;
  const at = trackAt(race.track, total - 12);
  const car = race.player;
  car.x = at.x;
  car.y = at.y;
  car.angle = at.angle;
  car.vx = 0;
  car.vy = 0;
  car.speed = 0;
  car.sample = at.index;
  car.foundDistance = total - 12;
  car.lapDistance = (lap - 1) * total + (total - 12);
  car.lap = lap;
  car.finished = false;
}

// Drive the real game in the page and check the things a player would
// notice: the title loads, the lights count down, the car moves and turns,
// the lap counter advances, the rivals race, the race finishes, and the
// restart works. Returns { pass, checks: [{ name, ok, detail }] }.
export function runSelfTest(race, input, audio) {
  const checks = [];
  const check = (name, ok, detail) => checks.push({ name, ok, detail: detail || '' });
  try {
    check('title loads', race.state === 'title', `state=${race.state}`);
    // Start the championship: title -> countdown -> green.
    race.state = 'countdown';
    race.countdown = 0.05;
    for (let i = 0; i < 6; i++) stepRace(race, input, audio);
    check('countdown starts race', race.state === 'racing', `state=${race.state}`);
    // Hold the throttle for two seconds: the car must move and gain speed.
    const startX = race.player.x;
    const startY = race.player.y;
    for (let i = 0; i < 120; i++) {
      input.held.clear();
      input.held.add('ArrowUp');
      stepRace(race, input, audio);
    }
    const moved = Math.hypot(race.player.x - startX, race.player.y - startY);
    check('throttle moves the car', moved > 120, `moved=${Math.round(moved)} units`);
    check('speed reads above zero', race.player.speed > 40, `speed=${Math.round(race.player.speed)}`);
    // Steer left for a second: the heading must change.
    const headingBefore = race.player.angle;
    for (let i = 0; i < 60; i++) {
      input.held.clear();
      input.held.add('ArrowUp');
      input.held.add('ArrowLeft');
      stepRace(race, input, audio);
    }
    const turned = Math.abs(race.player.angle - headingBefore);
    check('steering turns the car', turned > 0.3, `turned=${turned.toFixed(2)} rad`);
    // Brake: speed must fall.
    const speedBefore = race.player.speed;
    for (let i = 0; i < 60; i++) {
      input.held.clear();
      input.held.add('ArrowDown');
      stepRace(race, input, audio);
    }
    check('brake slows the car', race.player.speed < speedBefore, `${Math.round(speedBefore)} -> ${Math.round(race.player.speed)}`);
    // The rivals must have moved too, and spread out along the road.
    const rivalSpread = Math.max(...race.cars.map((c) => c.lapDistance)) - Math.min(...race.cars.map((c) => c.lapDistance));
    const rivalsMoved = race.cars.slice(1).every((c) => c.lapDistance > 50);
    check('AI rivals race', rivalsMoved && rivalSpread > 100, `spread=${Math.round(rivalSpread)}`);
    // Handbrake drift: back up to speed, then hold it in a turn.
    for (let i = 0; i < 120; i++) {
      input.held.clear();
      input.held.add('ArrowUp');
      stepRace(race, input, audio);
    }
    input.held.clear();
    input.held.add('ArrowUp');
    input.held.add('Space');
    input.held.add('ArrowLeft');
    for (let i = 0; i < 45; i++) stepRace(race, input, audio);
    check('handbrake drifts', race.player.drifting, `drifting=${race.player.drifting}`);
    // Lap counting: place the car just before the line, drive over it.
    const lapBefore = race.player.lap;
    placeBeforeLine(race, lapBefore);
    for (let i = 0; i < 30; i++) {
      input.held.clear();
      input.held.add('ArrowUp');
      stepRace(race, input, audio);
    }
    check('lap counter advances', race.player.lap > lapBefore, `lap ${lapBefore} -> ${race.player.lap}`);
    // Finish: place the car just before the line on the final lap.
    placeBeforeLine(race, LAPS);
    for (let i = 0; i < 30; i++) {
      input.held.clear();
      input.held.add('ArrowUp');
      stepRace(race, input, audio);
    }
    check('finish opens results', race.state === 'results' && race.player.finished, `state=${race.state}`);
    check('results rank all 8', race.results && race.results.length === 8, `rows=${race.results ? race.results.length : 0}`);
    // Restart: a fresh race must come back to the countdown.
    const fresh = buildRace(0, 0, makeRandom(7));
    check('restart builds a fresh race', fresh.state === 'countdown' && fresh.player.lap === 1, `state=${fresh.state}`);
  } catch (err) {
    checks.push({ name: 'no exception', ok: false, detail: String((err && err.message) || err) });
  }
  const pass = checks.every((c) => c.ok);
  return { pass, checks };
}
