// Monsoon Grand Prix — one tiny seeded random number generator.
//
// Every roll the game makes (puddle spots, rain drops, rival wobble) comes
// from here, so the same seed always builds the same race. The staged
// screenshots and the play-test lean on that: seed 7 is the same race every
// time it is opened.

// Mulberry32: small, fast, and good enough for puddles and weather.
export function makeRandom(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

// Roll a number between low and high (inclusive of low, exclusive of high).
export function rollBetween(random, low, high) {
  return low + random() * (high - low);
}

// Pick one item from a list, by a roll from the same generator.
export function pickOne(random, list) {
  return list[Math.floor(random() * list.length)];
}

// Shuffle a list in place with the seeded generator (Fisher-Yates).
export function shuffleList(random, list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const held = list[i];
    list[i] = list[j];
    list[j] = held;
  }
  return list;
}
