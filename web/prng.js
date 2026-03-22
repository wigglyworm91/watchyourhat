// Mulberry32 — fast, seedable PRNG. Replaces Python's random.seed() in mapgen.
// Returns a function that yields floats in [0, 1).
function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// random.randrange(0, n) equivalent
function randrange(rng, n) {
  return Math.floor(rng() * n);
}

// random.random() equivalent
function random(rng) {
  return rng();
}

// random.choice(array) equivalent
function choice(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

// random.sample(array, k) — k unique random elements
function sample(rng, arr, k) {
  const copy = arr.slice();
  const result = [];
  for (let i = 0; i < k; i++) {
    const idx = Math.floor(rng() * (copy.length - i));
    result.push(copy[idx]);
    copy[idx] = copy[copy.length - 1 - i];
  }
  return result;
}
