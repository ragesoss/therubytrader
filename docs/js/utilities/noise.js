import { Random } from './random.js';

const F2 = 0.3660254037844386;
const G2 = 0.21132486540518713;
const GRADIENTS = [1, 1, -1, 1, 1, -1, -1, -1, 1.4142, 0, -1.4142, 0, 0, 1.4142, 0, -1.4142];

/** 2D simplex noise, in about -1..1. */
export function makeNoise(seed) {
  const order = new Random(seed).shuffle(Array.from({ length: 256 }, (_, i) => i));
  const perm = new Uint8Array(512);
  for (let i = 0; i < 512; i++) perm[i] = order[i & 255];

  function corner(hash, x, y) {
    let t = 0.5 - x * x - y * y;
    if (t < 0) return 0;
    t *= t;
    const g = (hash & 7) * 2;
    return t * t * (GRADIENTS[g] * x + GRADIENTS[g + 1] * y);
  }

  function noise(x, y) {
    const s = (x + y) * F2;
    const i = Math.floor(x + s);
    const j = Math.floor(y + s);
    const t = (i + j) * G2;
    const x0 = x - (i - t);
    const y0 = y - (j - t);
    const i1 = x0 > y0 ? 1 : 0;
    const j1 = 1 - i1;
    const ii = i & 255;
    const jj = j & 255;
    return 70 * (
      corner(perm[ii + perm[jj]], x0, y0) +
      corner(perm[ii + i1 + perm[jj + j1]], x0 - i1 + G2, y0 - j1 + G2) +
      corner(perm[ii + 1 + perm[jj + 1]], x0 - 1 + 2 * G2, y0 - 1 + 2 * G2)
    );
  }

  noise.fbm = (x, y, octaves = 5, gain = 0.5) => {
    let sum = 0;
    let amplitude = 1;
    let total = 0;
    for (let o = 0; o < octaves; o++) {
      sum += amplitude * noise(x, y);
      total += amplitude;
      amplitude *= gain;
      x = x * 2 + 17.3;
      y = y * 2 - 9.1;
    }
    return sum / total;
  };

  /** Sharp crests where plain noise crosses zero; mountain ranges. 0..1 */
  noise.ridge = (x, y, octaves = 4) => {
    let sum = 0;
    let amplitude = 1;
    let total = 0;
    let previous = 1;
    for (let o = 0; o < octaves; o++) {
      let n = 1 - Math.abs(noise(x, y));
      n *= n;
      sum += n * amplitude * previous;
      total += amplitude;
      previous = n;
      amplitude *= 0.5;
      x = x * 2 - 5.7;
      y = y * 2 + 31.9;
    }
    return sum / total;
  };

  return noise;
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
