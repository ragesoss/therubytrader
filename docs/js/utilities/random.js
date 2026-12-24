// Every roll in the game comes from here, so an isle (and a whole journey) can
// be reproduced from its seed. Integer maths only: the same seed has to give
// the same isle in every browser.

export function hashString(text) {
  let h = 1779033703 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return finish(h);
}

function finish(h) {
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Mix any number of integers into one 32-bit hash. */
export function hashInts(...ints) {
  let h = 0x9e3779b9;
  for (const n of ints) {
    h = Math.imul(h ^ (n | 0), 0xcc9e2d51);
    h = (h << 15) | (h >>> 17);
    h = Math.imul(h, 0x1b873593) + 0x52dce729 | 0;
  }
  return finish(h);
}

/** A fixed number in [0, 1) for these integers. */
export const hashUnit = (...ints) => hashInts(...ints) / 4294967296;

export class Random {
  /** @param {string|number|number[]} seed text, an integer, or a saved state */
  constructor(seed) {
    if (Array.isArray(seed)) {
      this.state = seed.slice(0, 4);
      return;
    }
    const n = typeof seed === 'string' ? hashString(seed) : seed >>> 0;
    this.state = [hashInts(n, 1), hashInts(n, 2), hashInts(n, 3), 1];
    for (let i = 0; i < 12; i++) this.next();
  }

  /** sfc32 */
  next() {
    const s = this.state;
    const t = (((s[0] + s[1]) | 0) + s[3]) | 0;
    s[3] = (s[3] + 1) | 0;
    s[0] = s[1] ^ (s[1] >>> 9);
    s[1] = (s[2] + (s[2] << 3)) | 0;
    s[2] = (s[2] << 21) | (s[2] >>> 11);
    s[2] = (s[2] + t) | 0;
    return t >>> 0;
  }

  /** [0, 1) */
  roll() { return this.next() / 4294967296; }

  chance(p) { return this.roll() < p; }

  /** Whole number between lo and hi, both included, like Ruby's rand(lo..hi). */
  between(lo, hi) {
    return lo + Math.floor(this.roll() * (hi - lo + 1));
  }

  float(lo, hi) { return lo + this.roll() * (hi - lo); }

  /** Roughly bell-shaped around zero, within -1..1. */
  bell() { return (this.roll() + this.roll() + this.roll()) / 1.5 - 1; }

  sample(list) { return list[Math.floor(this.roll() * list.length)]; }

  /** Pick a key from { key: weight }. */
  weighted(table) {
    const entries = Array.isArray(table) ? table : Object.entries(table);
    let total = 0;
    for (const [, weight] of entries) total += weight;
    let r = this.roll() * total;
    for (const [key, weight] of entries) {
      r -= weight;
      if (r < 0) return key;
    }
    return entries[entries.length - 1][0];
  }

  shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.roll() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
}
