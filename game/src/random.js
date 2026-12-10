// A small seeded random number generator (mulberry32): the same seed gives the
// same mountain, the same encounters and the same screenshots.
export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An integer in [0, n) from `random`. */
export function rollInt(random, n) {
  return Math.floor(random() * n);
}

/** Pick one element of `list` from `random`. */
export function pick(random, list) {
  return list[rollInt(random, list.length)];
}

/** Fisher-Yates shuffle of a copy, driven by `random`. */
export function shuffled(random, list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = rollInt(random, i + 1);
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}
