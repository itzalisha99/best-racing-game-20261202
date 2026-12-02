// Monsoon Grand Prix — everything the eye sees, drawn in canvas code.
//
// The world is a dusk city in the rain: dark blocks with lit windows
// around a wet asphalt loop. The camera follows the player with a little
// look-ahead, so speed reads as the city sliding past. Every car is drawn
// from its own silhouette — a tuk-tuk never looks like a sedan — and the
// rain, smoke and spray are particles, not pictures.

import { VIEW_W, VIEW_H } from './config.js';

// A particle: smoke from a drift, spray from a puddle, sparks from boost.
export function makeParticles(random) {
  return { list: [], random };
}

export function spawnSmoke(particles, x, y, count) {
  for (let i = 0; i < count; i++) {
    particles.list.push({
      kind: 'smoke', x, y,
      vx: (particles.random() - 0.5) * 26, vy: (particles.random() - 0.5) * 26 - 12,
      life: 0.7 + particles.random() * 0.5, age: 0, size: 7 + particles.random() * 8,
    });
  }
}

export function spawnSpray(particles, x, y, count) {
  for (let i = 0; i < count; i++) {
    particles.list.push({
      kind: 'spray', x, y,
      vx: (particles.random() - 0.5) * 70, vy: -30 - particles.random() * 50,
      life: 0.35 + particles.random() * 0.25, age: 0, size: 2 + particles.random() * 2,
    });
  }
}

export function spawnSparks(particles, x, y, count) {
  for (let i = 0; i < count; i++) {
    particles.list.push({
      kind: 'spark', x, y,
      vx: (particles.random() - 0.5) * 160, vy: (particles.random() - 0.5) * 160,
      life: 0.3 + particles.random() * 0.3, age: 0, size: 2 + particles.random() * 2,
    });
  }
}

export function stepParticles(particles, dt) {
  const kept = [];
  for (const p of particles.list) {
    p.age += dt;
    if (p.age >= p.life) continue;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += p.kind === 'smoke' ? -14 * dt : 120 * dt;
    kept.push(p);
  }
  particles.list = kept;
}

// The city behind the road: seeded blocks with lit windows, drawn once to
// an offscreen canvas per track so the race loop never repaints them.
export function buildCityLayer(track, random) {
  const canvas = document.createElement('canvas');
  canvas.width = 3800;
  canvas.height = 2700;
  const g = canvas.getContext('2d');
  g.fillStyle = '#0b1020';
  g.fillRect(0, 0, canvas.width, canvas.height);
  // Wet ground sheen.
  const sheen = g.createLinearGradient(0, 0, 0, canvas.height);
  sheen.addColorStop(0, '#101830');
  sheen.addColorStop(1, '#0a0e1c');
  g.fillStyle = sheen;
  g.fillRect(0, 0, canvas.width, canvas.height);
  // Building blocks: dark slabs with warm and cool windows.
  for (let i = 0; i < 90; i++) {
    const w = 90 + random() * 190;
    const h = 70 + random() * 150;
    const x = random() * (canvas.width - w);
    const y = random() * (canvas.height - h);
    // Keep the road clear: skip any block that touches the centreline.
    let nearRoad = false;
    for (let s = 0; s < track.samples.length; s += 6) {
      const p = track.samples[s];
      if (p.x > x - 90 && p.x < x + w + 90 && p.y > y - 90 && p.y < y + h + 90) {
        nearRoad = true; break;
      }
    }
    if (nearRoad) continue;
    g.fillStyle = random() < 0.5 ? '#141b30' : '#182138';
    g.fillRect(x, y, w, h);
    g.strokeStyle = 'rgba(120,150,220,0.12)';
    g.strokeRect(x + 0.5, y + 0.5, w, h);
    const cols = Math.floor(w / 26);
    const rows = Math.floor(h / 30);
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        if (random() < 0.42) {
          g.fillStyle = random() < 0.7 ? 'rgba(255,196,110,0.75)' : 'rgba(140,200,255,0.7)';
          g.fillRect(x + 8 + c * 26, y + 9 + r * 30, 13, 16);
        }
      }
    }
  }
  return canvas;
}

// Draw the world for one frame. camera is { x, y } in world units (the
// centre of the screen). race holds the cars, track and particles.
// The camera sits a little closer than 1:1, so the cars read big and the
// race feels fast; the HUD and the rain stay in screen space, unzoomed.
export const CAMERA_ZOOM = 1.25;

export function drawWorld(ctx, race, camera) {
  const { track, cars, particles } = race;
  ctx.save();
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  // Deep dusk sky behind everything the camera can see.
  ctx.fillStyle = '#0b1020';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(CAMERA_ZOOM, CAMERA_ZOOM);
  ctx.translate(-camera.x, -camera.y);

  // City blocks, then the road.
  ctx.drawImage(race.cityLayer, 0, 0);
  drawTrack(ctx, track);
  drawPuddles(ctx, track, race.time);
  drawBoosts(ctx, track, race.time);

  // Cars, furthest first so the pack overlaps the right way.
  const ordered = [...cars].sort((a, b) => a.y - b.y);
  for (const car of ordered) drawCar(ctx, car);

  drawParticles(ctx, particles);
  ctx.restore();
}

// The asphalt: a wide dark stroke along the centreline, pale edges, a
// dashed centre line, red-white kerbs where the road bends hard, and the
// chequered start/finish line across the road at lap zero.
function drawTrack(ctx, track) {
  const pts = track.samples;
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
  };
  // Asphalt body: a pale rim first, so the road's edge reads against the
  // dark city, then the dark wet asphalt inside it.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  trace();
  ctx.strokeStyle = '#3d4763';
  ctx.lineWidth = track.width + 10;
  ctx.stroke();
  trace();
  ctx.strokeStyle = '#232a3d';
  ctx.lineWidth = track.width;
  ctx.stroke();
  // Wet sheen: a narrower, lighter stroke down the middle.
  trace();
  ctx.strokeStyle = 'rgba(90,120,180,0.16)';
  ctx.lineWidth = track.width * 0.62;
  ctx.stroke();
  // Dashed centre line.
  trace();
  ctx.strokeStyle = 'rgba(255,255,255,0.4)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 34]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Kerbs on the sharp bends: red-white blocks laid along the road's
  // outer edge, turned to sit square on the asphalt.
  for (let i = 0; i < track.count; i += 2) {
    if (Math.abs(track.turn[i]) < 0.11) continue;
    const p = pts[i];
    const q = pts[(i + 1) % track.count];
    const angle = Math.atan2(q.y - p.y, q.x - p.x);
    const nx = -Math.sin(angle);
    const ny = Math.cos(angle);
    const side = track.turn[i] > 0 ? -1 : 1;
    ctx.save();
    ctx.translate(p.x + nx * side * (track.width / 2 - 9), p.y + ny * side * (track.width / 2 - 9));
    ctx.rotate(angle);
    ctx.fillStyle = (i / 2) % 2 === 0 ? '#d93a2b' : '#f2ede2';
    ctx.fillRect(-8, -4, 16, 8);
    ctx.restore();
  }
  drawFinishLine(ctx, track);
}

// The chequered line across the road at the start, with a small flag post.
function drawFinishLine(ctx, track) {
  const at = track.samples[0];
  const next = track.samples[1];
  const angle = Math.atan2(next.y - at.y, next.x - at.x);
  const nx = -Math.sin(angle);
  const ny = Math.cos(angle);
  const cols = 8;
  const rows = 2;
  const cellW = track.width / cols;
  const cellH = 12;
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.rotate(angle);
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      ctx.fillStyle = (c + r) % 2 === 0 ? '#f2f2f2' : '#111111';
      ctx.fillRect(-track.width / 2 + c * cellW, -cellH + r * cellH, cellW, cellH);
    }
  }
  ctx.restore();
  // Flag post beside the line.
  ctx.fillStyle = '#20242e';
  ctx.fillRect(at.x + nx * (track.width / 2 + 8) - 3, at.y + ny * (track.width / 2 + 8) - 34, 6, 34);
  ctx.fillStyle = '#f2b705';
  ctx.beginPath();
  ctx.moveTo(at.x + nx * (track.width / 2 + 8) + 3, at.y + ny * (track.width / 2 + 8) - 34);
  ctx.lineTo(at.x + nx * (track.width / 2 + 8) + 26, at.y + ny * (track.width / 2 + 8) - 27);
  ctx.lineTo(at.x + nx * (track.width / 2 + 8) + 3, at.y + ny * (track.width / 2 + 8) - 20);
  ctx.closePath();
  ctx.fill();
}

// Puddles: pale ovals that shimmer as the race clock runs.
function drawPuddles(ctx, track, time) {
  for (const p of track.puddles) {
    const shimmer = 0.16 + 0.08 * Math.sin(time * 2.2 + p.x * 0.01);
    ctx.fillStyle = `rgba(150,190,255,${shimmer.toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.r, p.r * 0.55, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(200,225,255,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

// Boost strips: cyan chevrons across the road, pulsing gently.
function drawBoosts(ctx, track, time) {
  for (const b of track.boosts) {
    const pulse = 0.55 + 0.25 * Math.sin(time * 4);
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(b.angle);
    ctx.fillStyle = `rgba(45,226,230,${pulse.toFixed(3)})`;
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.moveTo(k * 26 - 12, -52);
      ctx.lineTo(k * 26 + 12, -52);
      ctx.lineTo(k * 26 + 26, 0);
      ctx.lineTo(k * 26 + 12, 0);
      ctx.lineTo(k * 26 - 2, -38);
      ctx.lineTo(k * 26 - 12, 0);
      ctx.lineTo(k * 26 - 26, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

// One car, drawn from its silhouette: tuk-tuk, hatch, sedan or SUV, each
// with its own body colour, roof, windows and headlights. The player's car
// wears a gold ring so it is easy to find in a pack.
function drawCar(ctx, car) {
  const def = car.def;
  const len = def.length;
  const wid = def.width;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Soft shadow under the car.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(2, 4, len * 0.55, wid * 0.6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Headlight beams: two pale cones ahead in the dusk.
  ctx.fillStyle = 'rgba(255,240,180,0.10)';
  ctx.beginPath();
  ctx.moveTo(len / 2, -wid * 0.28);
  ctx.lineTo(len / 2 + 78, -wid * 0.75);
  ctx.lineTo(len / 2 + 78, wid * 0.75);
  ctx.lineTo(len / 2, wid * 0.28);
  ctx.closePath();
  ctx.fill();
  // Body by silhouette.
  ctx.fillStyle = def.body;
  if (def.silhouette === 'tuk') {
    roundRect(ctx, -len / 2, -wid / 2, len, wid, 7);
    ctx.fill();
    ctx.fillStyle = def.roof;
    roundRect(ctx, -len * 0.28, -wid * 0.42, len * 0.5, wid * 0.84, 5);
    ctx.fill();
    ctx.fillStyle = '#f2b705';
    ctx.fillRect(len / 2 - 4, -wid / 2 + 2, 4, 5);
    ctx.fillRect(len / 2 - 4, wid / 2 - 7, 4, 5);
  } else if (def.silhouette === 'hatch') {
    roundRect(ctx, -len / 2, -wid / 2, len, wid, 9);
    ctx.fill();
    ctx.fillStyle = def.roof;
    roundRect(ctx, -len * 0.22, -wid * 0.4, len * 0.42, wid * 0.8, 6);
    ctx.fill();
  } else if (def.silhouette === 'sedan') {
    roundRect(ctx, -len / 2, -wid / 2, len, wid, 8);
    ctx.fill();
    ctx.fillStyle = def.roof;
    roundRect(ctx, -len * 0.18, -wid * 0.38, len * 0.4, wid * 0.76, 5);
    ctx.fill();
    ctx.fillStyle = 'rgba(20,30,50,0.85)';
    ctx.fillRect(-len * 0.02, -wid * 0.3, len * 0.08, wid * 0.6);
  } else {
    roundRect(ctx, -len / 2, -wid / 2, len, wid, 5);
    ctx.fill();
    ctx.fillStyle = def.roof;
    roundRect(ctx, -len * 0.38, -wid * 0.42, len * 0.72, wid * 0.84, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(20,30,50,0.85)';
    ctx.fillRect(len * 0.05, -wid * 0.34, len * 0.06, wid * 0.68);
  }
  // Windows, headlights, tail lights.
  ctx.fillStyle = 'rgba(180,220,255,0.85)';
  ctx.fillRect(len / 2 - 8, -wid * 0.32, 4, wid * 0.64);
  ctx.fillStyle = '#fff6c8';
  ctx.beginPath();
  ctx.arc(len / 2 - 1, -wid * 0.3, 2.6, 0, Math.PI * 2);
  ctx.arc(len / 2 - 1, wid * 0.3, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff2e2e';
  ctx.fillRect(-len / 2, -wid * 0.32, 3, 5);
  ctx.fillRect(-len / 2, wid * 0.32 - 5, 3, 5);
  // The player's gold ring, so the eye finds its own car in the pack.
  if (car.isPlayer) {
    ctx.strokeStyle = 'rgba(242,183,5,0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, len * 0.62 + 5, wid * 0.62 + 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawParticles(ctx, particles) {
  for (const p of particles.list) {
    const fade = 1 - p.age / p.life;
    if (p.kind === 'smoke') {
      ctx.fillStyle = `rgba(210,215,230,${(0.4 * fade).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 + p.age), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'spray') {
      ctx.fillStyle = `rgba(170,205,255,${(0.7 * fade).toFixed(3)})`;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    } else {
      ctx.fillStyle = `rgba(120,240,255,${fade.toFixed(3)})`;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
  }
}

// Rain over the whole screen: slanted streaks that fall in screen space,
// so the storm never depends on where the camera is.
export function drawRain(ctx, drops, time) {
  ctx.save();
  ctx.strokeStyle = 'rgba(170,200,255,0.28)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (const d of drops) {
    const y = (d.y + time * d.speed) % (VIEW_H + 40);
    const x = (d.x + time * 34) % (VIEW_W + 40);
    ctx.moveTo(x, y - 40);
    ctx.lineTo(x - 9, y - 26);
  }
  ctx.stroke();
  ctx.restore();
}
