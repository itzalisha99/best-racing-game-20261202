// Monsoon Grand Prix — the race itself: setup, loop, and screens.
//
// One file runs the show: it builds a race from a track and a car, steps
// every car on a fixed 60 Hz tick, and draws the world, the HUD and the
// menus. The screens are a small state machine — title, countdown, racing,
// results, championship, paused — and the race never reads the clock
// directly, so a staged screenshot can replay the same ticks every time.

import { VIEW_W, VIEW_H, TICK, CARS, RIVALS, POINTS, LAPS } from './config.js';
import { makeRandom, shuffleList } from './random.js';
import { TRACK_DEFS, buildTrack } from './tracks.js';
import { makeCar, stepCar, rankCars } from './physics.js';
import { makeRivalMind, driveRival } from './ai.js';
import { makeInput, readDriveInput, canvasClick } from './input.js';
import { makeAudio } from './audio.js';
import {
  makeParticles, spawnSmoke, spawnSpray, spawnSparks, stepParticles,
  buildCityLayer, drawWorld, drawRain,
} from './render.js';
import {
  formatTime, drawHud, drawCountdown, drawBanner,
  drawTitle, drawResults, drawChampionship, drawPaused,
} from './hud.js';

const SEED = 7;
const COUNTDOWN_SECONDS = 3.2;

// Build one race: the track, eight cars on the grid, rival minds, rain.
export function buildRace(trackIndex, pickedCar, random) {
  const def = TRACK_DEFS[trackIndex];
  const track = buildTrack(def, SEED + trackIndex * 13);
  const playerDef = CARS[pickedCar];
  const cars = [];
  const player = makeCar(playerDef, track, 7, 'You', true);
  cars.push(player);
  const rivalDefs = shuffleList(random, [...RIVALS]);
  const minds = [];
  for (let i = 0; i < rivalDefs.length; i++) {
    const rival = rivalDefs[i];
    const carDef = CARS.find((c) => c.id === rival.car);
    const car = makeCar(carDef, track, i, rival.name, false);
    cars.push(car);
    minds.push(makeRivalMind(random, 0.55 + random() * 0.45));
  }
  return {
    trackIndex, trackDefs: TRACK_DEFS, carDefs: CARS,
    track, cars, player, minds,
    state: 'countdown', raceTime: 0, countdown: COUNTDOWN_SECONDS,
    lights: 0, banner: null, bannerAge: 0,
    results: null, standings: null, playerStanding: 0,
    points: new Map(),
    pickedCar, time: 0,
    particles: makeParticles(random),
    cityLayer: buildCityLayer(track, random),
    rainDrops: makeRainDrops(random),
    camera: { x: player.x, y: player.y },
    finishedCount: 0, lastLapShown: 1,
  };
}

function makeRainDrops(random) {
  const drops = [];
  for (let i = 0; i < 130; i++) {
    drops.push({
      x: random() * (VIEW_W + 40),
      y: random() * (VIEW_H + 40),
      speed: 620 + random() * 420,
    });
  }
  return drops;
}

// Start the countdown again for a fresh race on the same track.
export function resetRace(race) {
  const fresh = buildRace(race.trackIndex, race.pickedCar, makeRandom(SEED + race.trackIndex));
  // Keep the championship points that were already banked.
  fresh.points = race.points;
  fresh.cityLayer = race.cityLayer;
  return fresh;
}

// One fixed tick of the race. input is the keyboard state; audio is the
// synth. A staged screenshot may hand in a drive override instead of the
// keyboard, so a scene can steer a line no key press could hold.
// Returns nothing; the race object is stepped in place.
export function stepRace(race, input, audio, driveOverride) {
  race.time += TICK;
  if (race.state === 'countdown') {
    const before = race.lights;
    race.countdown -= TICK;
    race.lights = Math.max(0, Math.min(3, Math.ceil((COUNTDOWN_SECONDS - race.countdown) / 1.0)));
    if (race.lights > before && race.lights < 3) audio.beep(false);
    if (race.countdown <= 0) {
      race.state = 'racing';
      race.raceTime = 0;
      audio.beep(true);
      showBanner(race, 'GO!', 'Three laps in the rain — mind the puddles.');
    }
    return;
  }
  if (race.state !== 'racing') return;

  race.raceTime += TICK;
  const playerInput = driveOverride || readDriveInput(input);
  const playerWasOff = race.player.offTrack;
  const playerWasBoost = race.player.onBoost;
  stepCar(race.player, playerInput, race.track, race.raceTime);
  for (let i = 0; i < race.minds.length; i++) {
    const rival = race.cars[i + 1];
    const mindInput = driveRival(rival, race.minds[i], race.track, race.player, race.raceTime, race.particles.random);
    stepCar(rival, mindInput, race.track, race.raceTime);
  }
  rankCars(race.cars);

  // Smoke while drifting, spray through puddles, sparks on a boost strip.
  for (const car of race.cars) {
    if (car.drifting) {
      spawnSmoke(race.particles, car.x - Math.cos(car.angle) * 14, car.y - Math.sin(car.angle) * 14, 2);
    }
    if (car.inPuddle && car.speed > 60) {
      spawnSpray(race.particles, car.x, car.y, 2);
    }
    if (car.onBoost && !car.boostSparked) {
      spawnSparks(race.particles, car.x, car.y, 10);
      car.boostSparked = true;
      if (car.isPlayer) audio.boost();
    }
    if (!car.onBoost) car.boostSparked = false;
  }
  stepParticles(race.particles, TICK);

  // Sound follows the player's car: engine pitch, skid, and a thud when
  // the road is left for the wet grass.
  audio.update(race.player.speed, race.player.def.topSpeed, race.player.drifting);
  if (race.player.offTrack && !playerWasOff) audio.thud();
  if (race.player.onBoost && !playerWasBoost) audio.boost();

  // Banners: a new lap, the last lap, and the finish.
  if (race.player.lap > race.lastLapShown && race.player.lap <= LAPS) {
    race.lastLapShown = race.player.lap;
    showBanner(race, race.player.lap === LAPS ? 'FINAL LAP!' : `LAP ${race.player.lap}`,
      race.player.lap === LAPS ? 'One more loop in the rain.' : `Best ${formatTime(race.player.bestLap)}`);
  }
  if (race.player.finished && race.state === 'racing') {
    finishRace(race);
  }
  // A rival that finishes is counted; when all eight are home, or the
  // player finished and 20 seconds have passed, the results open.
  const done = race.cars.filter((c) => c.finished).length;
  if (done !== race.finishedCount) race.finishedCount = done;
  if (race.player.finished && race.raceTime - race.player.finishTime > 6 && race.state === 'racing') {
    finishRace(race);
  }
  if (race.banner) {
    race.bannerAge += TICK;
    if (race.bannerAge > 2.2) race.banner = null;
  }
}

function showBanner(race, big, small) {
  race.banner = { big, small };
  race.bannerAge = 0;
}

// The race is over for the player: rank everyone, hand out points, and
// open the results screen (unfinished rivals take their place by distance).
export function finishRace(race) {
  const ordered = rankCars(race.cars);
  race.results = ordered.map((car, i) => {
    const points = POINTS[i] || 0;
    race.points.set(car.name, (race.points.get(car.name) || 0) + points);
    return { car, points };
  });
  race.state = 'results';
}

// After the third race, add the points up and rank the championship.
export function buildStandings(race) {
  const rows = race.cars.map((car) => ({
    car, points: race.points.get(car.name) || 0,
  }));
  rows.sort((a, b) => b.points - a.points);
  race.standings = rows;
  race.playerStanding = rows.findIndex((r) => r.car.isPlayer) + 1;
  race.state = 'championship';
}

// The camera chases the player with a look-ahead in the direction of
// travel, so the road ahead is always in view.
export function updateCamera(race) {
  const player = race.player;
  const look = 90;
  const targetX = player.x + Math.cos(player.angle) * look;
  const targetY = player.y + Math.sin(player.angle) * look;
  race.camera.x += (targetX - race.camera.x) * 0.08;
  race.camera.y += (targetY - race.camera.y) * 0.08;
}

// Put the camera exactly on the player at once. A staged screenshot plays
// a whole race forward before its one frame is drawn, so the chasing
// camera would still be sitting on the grid if it were only lerped once.
export function snapCamera(race) {
  const player = race.player;
  race.camera.x = player.x + Math.cos(player.angle) * 90;
  race.camera.y = player.y + Math.sin(player.angle) * 90;
}

// Draw one frame for the race's current screen.
export function drawRace(ctx, race) {
  if (race.state === 'title') { drawTitle(ctx, race); return; }
  drawWorld(ctx, race, race.camera);
  if (race.state === 'countdown') {
    drawCountdown(ctx, race.lights);
  } else if (race.state === 'racing' || race.state === 'paused') {
    drawHud(ctx, race);
    if (race.banner) {
      drawBanner(ctx, race.banner.big, race.banner.small, Math.max(0, 1 - race.bannerAge / 2.2));
    }
    if (race.state === 'paused') drawPaused(ctx);
  } else if (race.state === 'results') {
    drawResults(ctx, race);
  } else if (race.state === 'championship') {
    drawChampionship(ctx, race);
  }
  drawRain(ctx, race.rainDrops, race.time);
}

// ---- boot ----

// Start the game on a canvas: title screen first, then the championship.
// ?shot= stages a frozen scene for a screenshot; ?selftest=1 runs checks.
export function bootGame(canvas) {
  const ctx = canvas.getContext('2d');
  const input = makeInput();
  input.attach();
  const audio = makeAudio();
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const selftest = params.get('selftest') === '1';

  const random = makeRandom(SEED);
  let race = buildRace(0, 0, random);
  race.state = 'title';
  // A read-only handle for play-testing tools (and curious players).
  window.__game = { get race() { return race; } };

  canvas.addEventListener('pointerdown', (event) => {
    audio.unlock();
    handleClick(race, canvasClick(canvas, event));
  });
  window.addEventListener('keydown', (event) => {
    audio.unlock();
    if (event.code === 'KeyM') audio.toggleMute();
  });

  // Menus: Enter starts, 1–4 pick a car, R restarts, P pauses.
  function onKey() {
    if (input.wasPressed('Enter') || input.wasPressed('Space')) {
      if (race.state === 'title') startChampionship();
      else if (race.state === 'results') nextAfterResults();
      else if (race.state === 'championship') backToTitle();
    }
    if (input.wasPressed('KeyR') && race.state !== 'title') {
      race = resetRace(race);
    }
    if (input.wasPressed('KeyP') && race.state === 'racing') race.state = 'paused';
    else if (input.wasPressed('KeyP') && race.state === 'paused') race.state = 'racing';
    if (race.state === 'title') {
      for (let i = 0; i < 4; i++) {
        if (input.wasPressed(`Digit${i + 1}`)) race.pickedCar = i;
      }
    }
    input.clearPressed();
  }

  function startChampionship() {
    race = buildRace(0, race.pickedCar, makeRandom(SEED));
    race.state = 'countdown';
  }
  function nextAfterResults() {
    if (race.trackIndex === 2) buildStandings(race);
    else {
      const points = race.points;
      race = buildRace(race.trackIndex + 1, race.pickedCar, makeRandom(SEED + race.trackIndex + 1));
      race.points = points;
      race.state = 'countdown';
    }
  }
  function backToTitle() {
    race = buildRace(0, race.pickedCar, makeRandom(SEED));
    race.state = 'title';
  }
  function handleClick(currentRace, at) {
    if (currentRace.state === 'title') {
      for (const button of currentRace.carButtons || []) {
        if (at.x >= button.x && at.x <= button.x + button.w && at.y >= button.y && at.y <= button.y + button.h) {
          currentRace.pickedCar = button.index;
          return;
        }
      }
      const start = currentRace.startButton;
      if (start && at.x >= start.x && at.x <= start.x + start.w && at.y >= start.y && at.y <= start.y + start.h) {
        startChampionship();
      }
    } else if (currentRace.state === 'results' || currentRace.state === 'championship') {
      const next = currentRace.nextButton;
      if (next && at.x >= next.x && at.x <= next.x + next.w && at.y >= next.y && at.y <= next.y + next.h) {
        if (currentRace.state === 'results') nextAfterResults();
        else backToTitle();
      }
    }
  }

  if (shot) {
    // A staged scene: play the real rules forward from the fixed seed,
    // then freeze on one frame. Deterministic, so the screenshot is the
    // same every time it is taken.
    import('./shots.js').then(({ stageShot }) => {
      race = stageShot(shot, race, input, audio);
      snapCamera(race);
      updateCamera(race);
      drawRace(ctx, race);
      window.__race = race;
      window.__shotReady = true;
      document.title = `shot:${shot}`;
    });
    return { race: () => race };
  }

  if (selftest) {
    import('./shots.js').then(({ runSelfTest }) => {
      const result = runSelfTest(race, input, audio);
      window.__selftest = result;
      document.title = result.pass ? 'selftest:PASS' : 'selftest:FAIL';
      drawRace(ctx, race);
    });
    return { race: () => race };
  }

  // The live loop: fixed steps, no more than five per frame, so a slow
  // frame never spirals into a catch-up storm.
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    onKey();
    accumulator += dt;
    let steps = 0;
    while (accumulator >= TICK && steps < 5) {
      stepRace(race, input, audio);
      accumulator -= TICK;
      steps++;
    }
    if (steps === 5) accumulator = 0;
    updateCamera(race);
    drawRace(ctx, race);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { race: () => race };
}
