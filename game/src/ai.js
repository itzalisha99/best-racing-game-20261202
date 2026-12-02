// Monsoon Grand Prix — the seven rival drivers.
//
// A rival is not a script on rails: it reads the road ahead exactly like a
// player would, steers at a point down the road, brakes when the corner
// ahead is sharp, and wobbles a little in the wet like everyone else. The
// rubber band then nudges its pace toward the player, so the field stays
// close for a whole race instead of one car disappearing into the rain.

import { TICK, RUBBER_BAND_AHEAD, RUBBER_BAND_BEHIND, RUBBER_BAND_MAX } from './config.js';
import { trackAt } from './physics.js';

// A rival's private state: its racing-line offset, its nerve, and the
// little wobble that keeps it from looking like a machine.
export function makeRivalMind(random, skill) {
  return {
    lineOffset: (random() - 0.5) * 0.55,
    nerve: skill,
    wobble: random() * Math.PI * 2,
    wobbleSpeed: 0.6 + random() * 0.9,
  };
}

// One tick of rival thinking. Returns the same input shape stepCar takes:
// { steer, throttle, brake, handbrake }.
export function driveRival(car, mind, track, player, raceTime, random) {
  const def = car.def;
  const speed = Math.max(0, car.speed);

  // Look ahead down the road: further when fast, closer when slow, so the
  // car aims at a point it can actually reach instead of the next cone.
  const ahead = 90 + speed * 1.15;
  const target = trackAt(track, car.lapDistance + ahead);
  const aimX = target.x + target.nx * mind.lineOffset * track.width * 0.5;
  const aimY = target.y + target.ny * mind.lineOffset * track.width * 0.5;

  // Steer toward the aim point, with a human wobble in the wet.
  const wantAngle = Math.atan2(aimY - car.y, aimX - car.x);
  let diff = wantAngle - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const wobble = Math.sin(raceTime * mind.wobbleSpeed + mind.wobble) * 0.06;
  const steer = Math.max(-1, Math.min(1, diff * 2.2 + wobble));

  // Brake early for the corner ahead: read the road's turn a little way
  // down the lap and lift off before the bend, never in the middle of it.
  const cornerAt = trackAt(track, car.lapDistance + 150 + speed * 0.9);
  const cornerTurn = Math.abs(track.turn[cornerAt.index]);
  const safeSpeed = cornerTurn < 0.03 ? def.topSpeed
    : cornerTurn < 0.09 ? def.topSpeed * 0.72
    : cornerTurn < 0.16 ? def.topSpeed * 0.52
    : def.topSpeed * 0.38;

  // Rubber band: a rival far ahead of the player eases off, one far behind
  // finds a little extra pace. The gap is measured in road distance, and
  // the nudge is capped so it never looks like cheating.
  let pace = safeSpeed * (0.92 + mind.nerve * 0.1);
  if (player && !player.finished) {
    const gap = player.lapDistance - car.lapDistance;
    if (gap > RUBBER_BAND_AHEAD) pace *= 1 - RUBBER_BAND_MAX;
    else if (gap < -RUBBER_BAND_BEHIND) pace *= 1 + RUBBER_BAND_MAX;
  }
  // A rival that has already finished cruises home at parade pace.
  if (car.finished) pace = def.topSpeed * 0.4;

  const throttle = speed < pace ? 1 : 0.25;
  const brake = speed > pace * 1.08 ? 1 : 0;
  // Rivals almost never handbrake: they are quick, not show-offs.
  const handbrake = false;
  return { steer, throttle, brake, handbrake };
}
