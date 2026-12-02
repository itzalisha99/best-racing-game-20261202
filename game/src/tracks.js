// Monsoon Grand Prix — the three street circuits of rain-soaked Dhaka.
//
// Each track is a closed loop of control points through the city. The loop
// is smoothed into a dense centreline, and everything else — the asphalt,
// the kerbs, the racing line the rivals follow, the lap counter — reads
// off that one centreline, so a car can never disagree with the road about
// where the road is.

import { makeRandom, rollBetween } from './random.js';

export const TRACK_WIDTH = 150;
export const HALF_WIDTH = TRACK_WIDTH / 2;

// The three circuits. Same city, three very different shapes: a fast
// lakeside loop, a tight old-town hairpin circuit, and a long causeway
// sprint with a chicane that punishes anyone who arrives too fast.
export const TRACK_DEFS = [
  {
    id: 'lakeside',
    name: 'Hatirjheel Lakeside Loop',
    blurb: 'Fast and flowing. Sweeping bends around the lake — carry speed, trust the wet grip.',
    // The list starts mid-straight, so the start line and the whole grid
    // sit on straight road: every car leaves the line facing the road.
    points: [
      [1500, 380], [2400, 420], [3100, 700], [3300, 1300],
      [3050, 1900], [2400, 2150], [1600, 2050], [900, 2250], [450, 1750],
      [380, 1100], [480, 750], [700, 500],
    ],
    width: 150, puddles: 9, boosts: [0.22],
  },
  {
    id: 'oldtown',
    name: 'Old Town Hairpins',
    blurb: 'Tight and technical. Four hairpins in a row — brake early or meet the wall.',
    // The list starts mid-straight, so the start line and the whole grid
    // sit on straight road: every car leaves the line facing the road.
    points: [
      [1400, 500], [2100, 620], [2600, 550], [3100, 900],
      [2900, 1400], [3200, 1850], [2500, 2100], [1900, 1750], [1300, 2100],
      [700, 1900], [500, 1300], [900, 1000], [600, 600],
    ],
    width: 132, puddles: 12, boosts: [0.5],
  },
  {
    id: 'causeway',
    name: 'Buriganga Causeway Sprint',
    blurb: 'Long straights, one nasty chicane. Top speed matters — until it does not.',
    // The list starts mid-straight, so the start line and the whole grid
    // sit on straight road: every car leaves the line facing the road.
    points: [
      [1800, 550], [3200, 650], [3350, 1300], [2900, 1500],
      [2500, 1150], [1900, 1450], [1500, 1900], [2200, 2100], [3100, 2050],
      [3300, 1600], [2900, 2300], [1700, 2350], [700, 2100], [420, 1400],
      [500, 700],
    ],
    width: 140, puddles: 7, boosts: [0.18, 0.62],
  },
];

// Smooth one closed loop of control points into a dense centreline.
// Catmull-Rom through every point, 24 samples per span: dense enough that
// a straight line between two neighbours is never visibly wrong.
function smoothLoop(points, perSpan) {
  const out = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let s = 0; s < perSpan; s++) {
      const t = s / perSpan;
      const t2 = t * t;
      const t3 = t2 * t;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t
        + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2
        + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t
        + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2
        + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      out.push({ x, y });
    }
  }
  return out;
}

// Build one track: centreline samples with running distance, total length,
// a turn value per sample (how sharply the road bends there), puddles and
// boost strips placed by seed so every visit to the track is identical.
export function buildTrack(def, seed) {
  const random = makeRandom(seed);
  const samples = smoothLoop(def.points, 24);
  const count = samples.length;
  const cum = new Array(count + 1);
  cum[0] = 0;
  for (let i = 0; i < count; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % count];
    cum[i + 1] = cum[i] + Math.hypot(b.x - a.x, b.y - a.y);
  }
  const totalLength = cum[count];
  // Turn at each sample: the angle change across the next few samples.
  // Rivals read this to brake before a corner; the renderer reads it for kerbs.
  const turn = new Array(count);
  for (let i = 0; i < count; i++) {
    const a = samples[(i - 4 + count) % count];
    const b = samples[i];
    const c = samples[(i + 4) % count];
    const headingIn = Math.atan2(b.y - a.y, b.x - a.x);
    const headingOut = Math.atan2(c.y - b.y, c.x - b.x);
    let diff = headingOut - headingIn;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    turn[i] = diff;
  }
  // Puddles sit on the road at seeded fractions of the lap, slightly off
  // the centreline so a driver can steer around them — or plough through.
  // Never near the start line: the grid must launch on clean wet road.
  const puddles = [];
  for (let i = 0; i < def.puddles; i++) {
    const frac = 0.08 + ((i + rollBetween(random, 0.1, 0.9)) / def.puddles) * 0.86;
    const at = sampleAt(samples, cum, totalLength, frac * totalLength);
    const side = rollBetween(random, -0.45, 0.45) * def.width;
    puddles.push({
      x: at.x + at.nx * side,
      y: at.y + at.ny * side,
      r: rollBetween(random, 26, 46),
      frac,
    });
  }
  // Boost strips: chevron pads laid across the road at fixed lap fractions.
  const boosts = def.boosts.map((frac) => {
    const at = sampleAt(samples, cum, totalLength, frac * totalLength);
    return { x: at.x, y: at.y, angle: at.angle, frac };
  });
  return {
    def, samples, cum, totalLength, turn, puddles, boosts,
    width: def.width, count, seed,
  };
}

// The centreline sample at a distance along the lap, with its heading and
// its left/right normal. Distance wraps, so a lap is one long road.
export function sampleAt(samples, cum, totalLength, distance) {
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
  const x = a.x + (b.x - a.x) * t;
  const y = a.y + (b.y - a.y) * t;
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  return { x, y, angle, nx: -Math.sin(angle), ny: Math.cos(angle), index: lo };
}

// Where a car sits on the road: the nearest centreline sample, searched
// only near the car's last known sample so a jump across the map can never
// teleport a car halfway round the lap. Returns the sample index, the
// distance along the lap, and how far off the centreline the car is.
export function locateOnTrack(track, x, y, lastIndex) {
  const { samples, cum, count } = track;
  let best = lastIndex;
  let bestDist = Infinity;
  for (let off = -24; off <= 24; off++) {
    const i = (((lastIndex + off) % count) + count) % count;
    const dx = samples[i].x - x;
    const dy = samples[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestDist) { bestDist = d; best = i; }
  }
  const a = samples[best];
  const b = samples[(best + 1) % count];
  const segLen = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const along = ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / segLen;
  const clamped = Math.max(0, Math.min(segLen, along));
  const px = a.x + ((b.x - a.x) / segLen) * clamped;
  const py = a.y + ((b.y - a.y) / segLen) * clamped;
  const offCentre = Math.hypot(x - px, y - py);
  const distance = cum[best] + clamped;
  return { index: best, distance, offCentre, px, py };
}
