// Seeded random numbers for Ember Clash. One tiny generator, used everywhere
// the game needs chance (sparks, embers, torch flicker, stage dust) so a
// seeded demo frame always renders the same pixels.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [min, max] from a seeded generator. */
export function intBetween(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Pick one element of `items` from a seeded generator. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
