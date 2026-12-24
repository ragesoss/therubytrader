import { GRID, CELL, Heap } from './island.js';
import { BIOMES, BIOME_KEYS, B, isSea } from '../concepts/biome.js';

const COST = BIOME_KEYS.map(key => BIOMES[key].cost);
// To somebody who knows the way, these are no worse than crossing a field.
const WILDS = ['marsh', 'subtropical_desert', 'tropical_rain_forest', 'tropical_seasonal_forest'];
const COST_TO_A_WAYFINDER = BIOME_KEYS.map(key => BIOMES[WILDS.includes(key) ? 'grassland' : key].cost);
const STEPS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];

export const LEAGUES_A_DAY = 100;
export const LEAGUES_A_DAY_AT_SEA = 170;

/** Everywhere you could get to from one spot, how hard it would be, and which way to go. */
export class Reach {
  /** @param {{bySea?: boolean, wayfinder?: boolean, limit: number}} options  limit is in leagues of easy going */
  constructor(island, x, y, { limit, bySea = false, wayfinder = false }) {
    this.bySea = bySea;
    this.limit = limit;
    this.island = island;
    this.cost = new Float32Array(GRID * GRID).fill(Infinity);
    this.back = new Int32Array(GRID * GRID).fill(-1);
    const { cost, back } = this;
    const { grid } = island;
    const going = wayfinder ? COST_TO_A_WAYFINDER : COST;
    const heap = new Heap(cost);
    const start = bySea ? nearestSea(grid, x, y) : cellAt(x, y);
    this.start = start;
    if (start < 0) return;
    cost[start] = 0;
    heap.push(start);
    const settled = new Uint8Array(GRID * GRID);
    while (heap.size) {
      const c = heap.pop();
      if (settled[c]) continue;
      settled[c] = 1;
      const i = c % GRID;
      const j = (c - i) / GRID;
      for (const [di, dj, length] of STEPS) {
        const ni = i + di;
        const nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= GRID || nj >= GRID) continue;
        const n = nj * GRID + ni;
        if (settled[n] || isSea(grid[n]) !== bySea) continue;
        const reached = cost[c] + CELL * length * (going[grid[c]] + going[grid[n]]) / 2;
        if (reached < cost[n] && reached <= limit) {
          cost[n] = reached;
          back[n] = c;
          heap.push(n);
        }
      }
    }
  }

  costTo(place) {
    const c = this.bySea ? nearestSea(this.island.grid, place.x, place.y) : cellAt(place.x, place.y);
    return c < 0 ? Infinity : this.cost[c];
  }

  /** The way there, as a list of [x, y]. */
  pathTo(from, to) {
    let c = this.bySea ? nearestSea(this.island.grid, to.x, to.y) : cellAt(to.x, to.y);
    if (c < 0 || this.cost[c] === Infinity) return null;
    const points = [[to.x, to.y]];
    while (c >= 0) {
      const i = c % GRID;
      points.push([(i + 0.5) * CELL, ((c - i) / GRID + 0.5) * CELL]);
      c = this.back[c];
    }
    points.push([from.x, from.y]);
    return smoothed(simplified(points.reverse(), 9));
  }
}

const cellAt = (x, y) => Math.floor(y / CELL) * GRID + Math.floor(x / CELL);

/** The nearest bit of sea a ship could tie up in, if there is one close by. */
export function nearestSea(grid, x, y, within = 6) {
  const ci = Math.floor(x / CELL);
  const cj = Math.floor(y / CELL);
  let found = -1;
  let least = Infinity;
  for (let j = Math.max(0, cj - within); j <= Math.min(GRID - 1, cj + within); j++) {
    for (let i = Math.max(0, ci - within); i <= Math.min(GRID - 1, ci + within); i++) {
      const c = j * GRID + i;
      const d = (i - ci) ** 2 + (j - cj) ** 2;
      if (isSea(grid[c]) && d < least && d <= within * within && opensOut(grid, i, j)) { least = d; found = c; }
    }
  }
  return found;
}

/** Enough water to be the sea, and not a puddle that the tide left. */
function opensOut(grid, i, j) {
  let wet = 0;
  for (let dj = -3; dj <= 3; dj++) {
    for (let di = -3; di <= 3; di++) {
      const c = (j + dj) * GRID + i + di;
      if (c >= 0 && c < grid.length && isSea(grid[c])) wet++;
    }
  }
  return wet >= 14;
}

export function lengthOf(points) {
  let total = 0;
  for (let p = 1; p < points.length; p++) total += Math.hypot(points[p][0] - points[p - 1][0], points[p][1] - points[p - 1][1]);
  return total;
}

/** The spot a given number of leagues along a path. */
export function along(points, distance) {
  let left = distance;
  for (let p = 1; p < points.length; p++) {
    const [x0, y0] = points[p - 1];
    const [x1, y1] = points[p];
    const step = Math.hypot(x1 - x0, y1 - y0);
    if (left <= step) {
      const t = step ? left / step : 0;
      return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
    }
    left -= step;
  }
  return points[points.length - 1];
}

function simplified(points, tolerance) {
  if (points.length < 3) return points;
  const [ax, ay] = points[0];
  const [bx, by] = points[points.length - 1];
  const length = Math.hypot(bx - ax, by - ay) || 1;
  let furthest = 0;
  let at = 0;
  for (let p = 1; p < points.length - 1; p++) {
    const d = Math.abs((points[p][0] - ax) * (by - ay) - (points[p][1] - ay) * (bx - ax)) / length;
    if (d > furthest) { furthest = d; at = p; }
  }
  if (furthest <= tolerance) return [points[0], points[points.length - 1]];
  return simplified(points.slice(0, at + 1), tolerance).slice(0, -1).concat(simplified(points.slice(at), tolerance));
}

/** Cut the corners twice, which is about how a path gets worn in. */
function smoothed(points) {
  let line = points;
  for (let round = 0; round < 2; round++) {
    const next = [line[0]];
    for (let p = 0; p < line.length - 1; p++) {
      const [x0, y0] = line[p];
      const [x1, y1] = line[p + 1];
      next.push([x0 * 0.75 + x1 * 0.25, y0 * 0.75 + y1 * 0.25], [x0 * 0.25 + x1 * 0.75, y0 * 0.25 + y1 * 0.75]);
    }
    next.push(line[line.length - 1]);
    line = next;
  }
  return line;
}
