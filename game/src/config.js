// Monsoon Grand Prix — tuning, cars, tracks, points. One job: the numbers
// every other file reads, so a balance change lives in exactly one place.

// Canvas the game draws into (the page is fixed-size, the world scrolls).
export const VIEW_W = 1280;
export const VIEW_H = 720;

// Fixed-step simulation: 60 ticks a second, so a race plays the same on
// any machine and a staged screenshot can be replayed tick for tick.
export const TICK = 1 / 60;
export const LAPS = 3;
export const RACERS = 8;

// Speeds are in world units per second. The HUD reads them as km/h at
// 0.85 per unit, so a car flat out shows a proper racing speed.
export function speedKmh(unitsPerSecond) {
  return Math.round(unitsPerSecond * 0.85);
}

// The four cars you can pick. Same physics for the player and the rivals;
// the numbers are what make each one feel different on the road.
export const CARS = [
  {
    id: 'mishuk',
    name: 'Mishuk Rocket',
    blurb: 'Tiny tuk-tuk. Leaps off the line, dances in the rain.',
    topSpeed: 210, acceleration: 110, grip: 0.62, drift: 0.85,
    length: 30, width: 20, body: '#f2b705', roof: '#0e7c7b', silhouette: 'tuk',
  },
  {
    id: 'cng',
    name: 'CNG Cruiser',
    blurb: 'Green city hatch. Honest everywhere, brilliant nowhere.',
    topSpeed: 230, acceleration: 100, grip: 0.72, drift: 0.6,
    length: 34, width: 21, body: '#1faa59', roof: '#123f2a', silhouette: 'hatch',
  },
  {
    id: 'dart',
    name: 'Dhanmondi Dart',
    blurb: 'Long silver sedan. Fastest on the straight, loose in the wet.',
    topSpeed: 258, acceleration: 95, grip: 0.55, drift: 0.95,
    length: 42, width: 20, body: '#c8d2dc', roof: '#33475c', silhouette: 'sedan',
  },
  {
    id: 'bruiser',
    name: 'Gulshan Bruiser',
    blurb: 'Big boxy SUV. Slow to wake, glued to the road once moving.',
    topSpeed: 225, acceleration: 82, grip: 0.86, drift: 0.4,
    length: 44, width: 24, body: '#d94f30', roof: '#5c1f14', silhouette: 'suv',
  },
];

// Rival names and the car each one drives. The field is always the same
// eight faces, so a rival you beat on track one remembers it on track two.
export const RIVALS = [
  { name: 'Runa', car: 'dart' },
  { name: 'Tanvir', car: 'bruiser' },
  { name: 'Mitu', car: 'cng' },
  { name: 'Shakil', car: 'mishuk' },
  { name: 'Nusrat', car: 'dart' },
  { name: 'Arif', car: 'bruiser' },
  { name: 'Popy', car: 'cng' },
];

// Championship points for finishing 1st..8th on one track.
export const POINTS = [25, 18, 15, 12, 10, 8, 6, 4];

// How far ahead of the player the rubber band lets a rival run before it
// eases off, and how much extra pace a trailing rival is given, so the
// field stays close for a whole race instead of spreading out by lap two.
export const RUBBER_BAND_AHEAD = 420;
export const RUBBER_BAND_BEHIND = 520;
export const RUBBER_BAND_MAX = 0.09;
