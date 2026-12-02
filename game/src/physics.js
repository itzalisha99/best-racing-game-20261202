// Monsoon Grand Prix — how a car moves, slides, and counts its laps.
//
// One car is a point with a heading and a velocity. The road is wet, so
// the car never grips perfectly: part of its speed always points where it
// is going, part of it points where it was going, and the grip number
// decides how fast the second part dies. Hold the handbrake and the grip
// falls away on purpose — that is the drift.

import { TICK, LAPS } from './config.js';
import { locateOnTrack } from './tracks.js';

// A fresh car on the grid: placed just behind the start line, facing the
// road, not moving. slot 0 is the front of the grid.
export function makeCar(carDef, track, slot, name, isPlayer) {
  const behind = 46 + slot * 52;
  const side = (slot % 2 === 0 ? -1 : 1) * (track.width * 0.22);
  const start = sampleStart(track, behind, side);
  return {
    name, def: carDef, isPlayer,
    x: start.x, y: start.y, angle: start.angle,
    vx: 0, vy: 0, speed: 0,
    sample: start.index, lapDistance: -behind,
    lap: 1, finished: false, finishTime: 0,
    lapStart: 0, lastLap: 0, bestLap: 0,
    // Raw centreline distance of the last tick (0..totalLength). The lap
    // counter adds the wrapped step between ticks, so crossing the line
    // keeps counting forward instead of jumping back to zero.
    foundDistance: (track.totalLength - behind + track.totalLength) % track.totalLength,
    position: slot + 1, offTrack: false, inPuddle: false, onBoost: false,
    drifting: false, smoke: 0, steer: 0, throttle: 0,
    finishedRank: 0,
  };
}

// The grid slot's spot: a distance behind the line, offset to one side.
function sampleStart(track, behind, side) {
  const total = track.totalLength;
  const d = ((total - behind) % total + total) % total;
  const at = trackAt(track, d);
  return {
    x: at.x + at.nx * side, y: at.y + at.ny * side,
    angle: at.angle, index: at.index,
  };
}

// Centreline sample at a lap distance (thin wrapper over the samples).
export function trackAt(track, distance) {
  const { samples, cum, totalLength } = track;
  let d = ((distance % totalLength) + totalLength) % totalLength;
  let lo = 0;
  let hi = samples.length;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= d) lo = mid; else hi = mid;
  }
  const a = samples[lo];
  const b = samples[(lo + 1) % samples.length];
  const span = cum[lo + 1] - cum[lo] || 1;
  const t = (d - cum[lo]) / span;
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  return {
    x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t,
    angle, nx: -Math.sin(angle), ny: Math.cos(angle), index: lo,
  };
}

// One tick of driving. input is { steer (-1..1), throttle (0..1),
// brake (0..1), handbrake (true/false) }. raceTime is seconds since the
// green light. Returns nothing; the car is moved in place.
export function stepCar(car, input, track, raceTime) {
  const def = car.def;

  // Steering only bites while the car is rolling, and bites less at speed.
  // The heading turns first; the velocity keeps its old direction, so the
  // car slides until the grip pulls its travel back behind its nose.
  const rolling = Math.hypot(car.vx, car.vy);
  const steerAuthority = 2.6 / (1 + rolling * 0.011);
  const forwardBefore = car.vx * Math.cos(car.angle) + car.vy * Math.sin(car.angle);
  car.angle += input.steer * steerAuthority * TICK * Math.sign(forwardBefore || 1)
    * Math.min(1, rolling / 30);
  car.steer = input.steer;

  // Now split the UNCHANGED velocity into forward (where the nose points
  // now) and sideways (where the car is actually sliding). Grip kills the
  // sideways part; a turn under the velocity is what creates it.
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const nx = -fy;
  const ny = fx;
  let forward = car.vx * fx + car.vy * fy;
  let sideways = car.vx * nx + car.vy * ny;

  // Engine, brake, and the boost strip's shove.
  if (input.throttle > 0 && forward < def.topSpeed) {
    forward += def.acceleration * input.throttle * TICK;
  }
  if (input.brake > 0) {
    forward -= 150 * input.brake * TICK;
    if (forward < -28) forward = -28;
  }
  if (car.onBoost) forward += 60 * TICK;
  if (forward > def.topSpeed * 1.12) forward = def.topSpeed * 1.12;

  // Rolling drag, heavier off the road; puddles drag harder still.
  let drag = 0.12 + Math.abs(forward) * 0.00045;
  if (car.offTrack) drag += 0.35;
  if (car.inPuddle) drag += 0.4;
  forward -= forward * drag * TICK * 3;

  // Grip: the sideways speed decays toward zero. A handbrake cut, a wet
  // puddle, or a low-grip car all let it live longer — that is the slide.
  let gripRate = def.grip * 6.5;
  if (input.handbrake) gripRate *= 0.22;
  if (car.inPuddle) gripRate *= 0.55;
  sideways *= Math.max(0, 1 - gripRate * TICK);
  car.drifting = input.handbrake && Math.abs(sideways) > 26;

  car.vx = fx * forward + nx * sideways;
  car.vy = fy * forward + ny * sideways;
  car.x += car.vx * TICK;
  car.y += car.vy * TICK;
  car.speed = Math.hypot(car.vx, car.vy);

  // Where is the car on the road now, and is it still on the asphalt?
  const found = locateOnTrack(track, car.x, car.y, car.sample);
  car.sample = found.index;
  car.offTrack = found.offCentre > track.width / 2 - 4;
  car.lapDistance += signedStep(found.distance, car.foundDistance, track.totalLength);
  car.foundDistance = found.distance;

  // Puddles: a circle check against the seeded spots.
  car.inPuddle = false;
  for (const p of track.puddles) {
    const dx = car.x - p.x;
    const dy = car.y - p.y;
    if (dx * dx + dy * dy < p.r * p.r) { car.inPuddle = true; break; }
  }
  // Boost strips: a short box across the road at the strip's lap fraction.
  car.onBoost = false;
  for (const b of track.boosts) {
    const stripAt = b.frac * track.totalLength;
    const gap = Math.abs(wrapDistance(car.lapDistance, stripAt, track.totalLength));
    if (gap < 34 && found.offCentre < track.width / 2) { car.onBoost = true; break; }
  }

  // Laps: every full loop past the line is one more lap. A lap time is
  // stamped when the line is crossed, and the best lap is kept.
  if (!car.finished && car.lapDistance >= track.totalLength * car.lap) {
    const lapTime = raceTime - car.lapStart;
    car.lastLap = lapTime;
    if (car.bestLap === 0 || lapTime < car.bestLap) car.bestLap = lapTime;
    car.lap += 1;
    car.lapStart = raceTime;
    if (car.lap > LAPS) {
      car.finished = true;
      car.finishTime = raceTime;
      car.lap = LAPS;
    }
  }
}

// The signed step between two lap distances, wrapping at the line, so a
// car that crosses the start/finish keeps counting forward, not backward.
function signedStep(now, before, total) {
  let step = now - before;
  if (step > total / 2) step -= total;
  if (step < -total / 2) step += total;
  return step;
}

// Shortest signed distance between two points on the loop.
function wrapDistance(a, b, total) {
  let d = a - b;
  while (d > total / 2) d -= total;
  while (d < -total / 2) d += total;
  return d;
}

// Rank every car by how far round the race it has travelled: finished cars
// by their finish time, the rest by total distance. Sets .position on each.
export function rankCars(cars) {
  const ordered = [...cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return totalTravelled(b) - totalTravelled(a);
  });
  ordered.forEach((car, i) => { car.position = i + 1; });
  return ordered;
}

export function totalTravelled(car) {
  // The raw distance, negative while a car is still on the grid: clamping
  // it at zero would tie every car behind the line and hand the player a
  // free first place at the green light.
  return car.finished ? 1e9 - car.finishTime : car.lapDistance;
}
