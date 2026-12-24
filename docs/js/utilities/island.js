import Delaunator from '../vendor/delaunator.js';
import { Random, hashString, hashUnit } from './random.js';
import { makeNoise, clamp, lerp, smoothstep } from './noise.js';
import { B, isSea } from '../concepts/biome.js';

// The first isle came from Red Blob's mapgen2, as one big picture. This raises
// a new isle for each game in the same spirit: scatter points, find the coast,
// push up mountains, let the rain find its way down, and see what grows.
// https://www.redblobgames.com/maps/mapgen2/

export const MAP_SIZE = 4096; // leagues, along each side
export const GRID = 512;      // cells along each side of the lookup grid
export const CELL = MAP_SIZE / GRID;

const SPACING = 44;
const ACROSS = Math.ceil(MAP_SIZE / SPACING);
const REGIONS = ACROSS * ACROSS;

/** What an isle must have room for before anyone is asked to live on it. */
const ENOUGH = {
  mountain: 160, snow: 60, tundra: 60, marsh: 70, coast: 1500, river: 500, taiga: 300,
  tropical_rain_forest: 150, subtropical_desert: 100, grassland: 500
};

export class Island {
  constructor(fields) { Object.assign(this, fields); }

  indexAt(x, y) {
    const cx = clamp(Math.floor(x / CELL), 0, GRID - 1);
    const cy = clamp(Math.floor(y / CELL), 0, GRID - 1);
    return this.grid[cy * GRID + cx];
  }
}

export function raiseIsland(seed) {
  let best = null;
  for (let attempt = 0; attempt < 12; attempt++) {
    const island = attemptIsland(`${seed}/${attempt}`);
    island.seed = seed;
    const short = shortfall(island);
    if (!best || short < best.short) best = { island, short };
    if (short === 0) break;
  }
  return best.island;
}

function shortfall({ counts, mainland }) {
  let short = 0;
  for (const [biome, cells] of Object.entries(ENOUGH)) {
    short += Math.max(0, 1 - counts[B[biome]] / cells);
  }
  return short + Math.max(0, 0.8 - mainland) * 10;
}

function attemptIsland(seed) {
  const number = hashString(seed);
  const random = new Random(number);
  const noise = makeNoise(hashString(seed + ' land'));
  const weather = makeNoise(hashString(seed + ' weather'));
  const ripple = makeNoise(hashString(seed + ' ripple'));

  // Points on a jittered grid, so the one nearest any spot is easy to find.
  const xs = new Float32Array(REGIONS);
  const ys = new Float32Array(REGIONS);
  const coords = new Float64Array(REGIONS * 2);
  for (let j = 0; j < ACROSS; j++) {
    for (let i = 0; i < ACROSS; i++) {
      const r = j * ACROSS + i;
      xs[r] = coords[2 * r] = (i + 0.5 + (random.roll() - 0.5) * 0.86) * SPACING;
      ys[r] = coords[2 * r + 1] = (j + 0.5 + (random.roll() - 0.5) * 0.86) * SPACING;
    }
  }
  const { triangles, halfedges } = new Delaunator(coords);
  const neighbors = findNeighbors(triangles, halfedges);

  const { ocean, lake } = findCoast(random, noise, xs, ys, neighbors);
  const elevation = pushUpMountains(random, noise, xs, ys, neighbors, ocean, lake);
  const rivers = letItRain(random, weather, xs, ys, triangles, halfedges, elevation, ocean, lake);
  const { biome, temperature, moisture } = seeWhatGrows(
    random, weather, xs, ys, neighbors, elevation, ocean, lake, rivers
  );

  // Coordinates are nudged by a little noise before looking up the nearest
  // point, which turns straight Voronoi edges into believable shores.
  const nudge = (x, y, out) => {
    const u = x / 150;
    const v = y / 150;
    out[0] = x + 21 * ripple(u, v) + 9 * ripple(u * 2.7 + 40, v * 2.7) + 4 * ripple(u * 7, v * 7 + 90);
    out[1] = y + 21 * ripple(u + 71, v - 33) + 9 * ripple(u * 2.7, v * 2.7 + 57) + 4 * ripple(u * 7 - 44, v * 7);
  };
  const nearest = (x, y) => {
    const ci = clamp(Math.floor(x / SPACING), 0, ACROSS - 1);
    const cj = clamp(Math.floor(y / SPACING), 0, ACROSS - 1);
    let found = 0;
    let least = Infinity;
    for (let j = Math.max(0, cj - 2); j <= Math.min(ACROSS - 1, cj + 2); j++) {
      for (let i = Math.max(0, ci - 2); i <= Math.min(ACROSS - 1, ci + 2); i++) {
        const r = j * ACROSS + i;
        const dx = xs[r] - x;
        const dy = ys[r] - y;
        const d = dx * dx + dy * dy;
        if (d < least) { least = d; found = r; }
      }
    }
    return found;
  };

  // Rivers were laid along the un-nudged mesh; move them to match the shores.
  const place = [0, 0];
  const settle = (x, y) => {
    let px = x;
    let py = y;
    for (let i = 0; i < 3; i++) {
      nudge(px, py, place);
      px += x - place[0];
      py += y - place[1];
    }
    return [px, py];
  };
  for (const river of rivers.paths) river.points = river.points.map(([x, y]) => settle(x, y));

  const regionGrid = new Uint16Array(GRID * GRID);
  const grid = new Uint8Array(GRID * GRID);
  for (let j = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++) {
      nudge((i + 0.5) * CELL, (j + 0.5) * CELL, place);
      const r = nearest(place[0], place[1]);
      regionGrid[j * GRID + i] = r;
      grid[j * GRID + i] = biome[r];
    }
  }
  const shore = distanceToShore(grid);
  for (let c = 0; c < grid.length; c++) {
    if (isSea(grid[c])) {
      if (shore[c] <= 5) grid[c] = B.ocean_border;
    } else if (shore[c] <= 4 && grid[c] !== B.lake && grid[c] !== B.marsh) {
      grid[c] = B.coast;
    }
  }
  drawRivers(grid, rivers.paths);

  const counts = new Uint32Array(Object.keys(B).length);
  for (const b of grid) counts[b]++;
  const lands = labelLands(grid);

  return new Island({
    grid, counts, shore, regionGrid, rivers: rivers.paths, ...lands,
    regions: { xs, ys, elevation, temperature, moisture, biome, ocean, lake },
    ripple
  });
}

function findNeighbors(triangles, halfedges) {
  const lists = Array.from({ length: REGIONS }, () => []);
  for (let e = 0; e < triangles.length; e++) {
    if (e < halfedges[e] || halfedges[e] === -1) {
      const a = triangles[e];
      const b = triangles[e % 3 === 2 ? e - 2 : e + 1];
      lists[a].push(b);
      lists[b].push(a);
    }
  }
  return lists;
}

function findCoast(random, noise, xs, ys, neighbors) {
  const frequency = random.float(1.1, 1.9);
  const ox = random.float(-50, 50);
  const oy = random.float(-50, 50);
  const squareness = random.float(0, 0.75);
  const raggedness = random.float(0.8, 1.15);
  // Up to three great bays, bitten out of the edge of the isle.
  const bays = Array.from({ length: random.between(1, 3) }, () => ({
    x: random.float(-1, 1), y: random.float(-1, 1), size: random.float(0.25, 0.5), depth: random.float(0.15, 0.45)
  })).filter(bay => Math.abs(bay.x) + Math.abs(bay.y) > 0.75);

  const height = new Float32Array(REGIONS);
  for (let r = 0; r < REGIONS; r++) {
    const nx = xs[r] / MAP_SIZE * 2 - 1;
    const ny = ys[r] / MAP_SIZE * 2 - 1;
    const square = 1 - (1 - nx * nx) * (1 - ny * ny);
    const round = Math.min(1, (nx * nx + ny * ny) / 1.15);
    let h = noise.fbm(nx * frequency + ox, ny * frequency + oy, 6, 0.55) * raggedness - lerp(round, square, squareness) * 1.05;
    for (const bay of bays) {
      const d = ((nx - bay.x) ** 2 + (ny - bay.y) ** 2) / (bay.size * bay.size);
      if (d < 1) h -= bay.depth * (1 - d) * (1 - d);
    }
    height[r] = h;
  }
  const level = height.slice().sort()[Math.floor(REGIONS * (1 - random.float(0.38, 0.45)))];

  const water = new Uint8Array(REGIONS);
  const ocean = new Uint8Array(REGIONS);
  const lake = new Uint8Array(REGIONS);
  const queue = [];
  for (let r = 0; r < REGIONS; r++) {
    const edge = Math.max(Math.abs(xs[r] / MAP_SIZE * 2 - 1), Math.abs(ys[r] / MAP_SIZE * 2 - 1));
    water[r] = height[r] < level || edge > 0.94 ? 1 : 0;
    if (edge > 0.94) { ocean[r] = 1; queue.push(r); }
  }
  for (let q = 0; q < queue.length; q++) {
    for (const n of neighbors[queue[q]]) {
      if (water[n] && !ocean[n]) { ocean[n] = 1; queue.push(n); }
    }
  }
  // What the sea can't reach is a lake, unless it's too big to be believed.
  for (let r = 0; r < REGIONS; r++) {
    if (!water[r] || ocean[r] || lake[r]) continue;
    const pool = [r];
    lake[r] = 1;
    for (let q = 0; q < pool.length; q++) {
      for (const n of neighbors[pool[q]]) {
        if (water[n] && !ocean[n] && !lake[n]) { lake[n] = 1; pool.push(n); }
      }
    }
    if (pool.length > 26) for (const p of pool.slice(18)) lake[p] = 0;
  }
  return { ocean, lake };
}

function pushUpMountains(random, noise, xs, ys, neighbors, ocean, lake) {
  const inland = new Float32Array(REGIONS).fill(-1);
  const queue = [];
  for (let r = 0; r < REGIONS; r++) if (ocean[r]) { inland[r] = 0; queue.push(r); }
  for (let q = 0; q < queue.length; q++) {
    const r = queue[q];
    for (const n of neighbors[r]) {
      if (inland[n] < 0) { inland[n] = inland[r] + 1; queue.push(n); }
    }
  }
  const furthest = inland.reduce((a, b) => Math.max(a, b), 1);
  const ox = random.float(-50, 50);
  const oy = random.float(-50, 50);
  const frequency = random.float(1.2, 1.9);
  const raw = new Float32Array(REGIONS);
  for (let r = 0; r < REGIONS; r++) {
    if (ocean[r]) continue;
    const nx = xs[r] / MAP_SIZE * 2 - 1;
    const ny = ys[r] / MAP_SIZE * 2 - 1;
    const in01 = inland[r] / furthest;
    const ridge = noise.ridge(nx * frequency + ox, ny * frequency + oy, 4);
    raw[r] = 0.2 * in01 + 1.1 * ridge ** 3 * smoothstep(0.03, 0.26, in01) + 0.14 * noise.fbm(nx * 4, ny * 4, 3);
  }
  // Rank everything and stretch it, so there's always much low land and a
  // little high land, however the noise fell.
  const land = [];
  for (let r = 0; r < REGIONS; r++) if (!ocean[r]) land.push(r);
  land.sort((a, b) => raw[a] - raw[b]);
  const elevation = new Float32Array(REGIONS);
  land.forEach((r, i) => {
    const y = i / land.length;
    elevation[r] = 0.03 + 0.97 * (1.0488 - Math.sqrt(1.1 * (1 - y))) / 1.0488;
  });
  for (let r = 0; r < REGIONS; r++) {
    if (ocean[r]) elevation[r] = -0.04 * Math.min(6, 1 + depthFrom(r, neighbors, ocean));
    if (lake[r]) elevation[r] = Math.min(...neighbors[r].map(n => (ocean[n] ? 1 : elevation[n])), elevation[r]);
  }
  return elevation;
}

const depthFrom = (r, neighbors, ocean) => (neighbors[r].every(n => ocean[n]) ? 3 : 0);

function letItRain(random, weather, xs, ys, triangles, halfedges, elevation, ocean, lake) {
  const count = triangles.length / 3;
  const height = new Float32Array(count);
  const cx = new Float32Array(count);
  const cy = new Float32Array(count);
  const atSea = new Uint8Array(count);
  for (let t = 0; t < count; t++) {
    let seas = 0;
    for (let k = 0; k < 3; k++) {
      const r = triangles[3 * t + k];
      cx[t] += xs[r] / 3;
      cy[t] += ys[r] / 3;
      height[t] += elevation[r] / 3;
      seas += ocean[r];
    }
    atSea[t] = seas > 0 ? 1 : 0;
  }

  // Work uphill from the sea; each triangle drains to whichever reached it.
  const downhill = new Int32Array(count).fill(-1);
  const seen = new Uint8Array(count);
  const order = [];
  const heap = new Heap(height);
  for (let t = 0; t < count; t++) if (atSea[t]) { seen[t] = 1; heap.push(t); }
  while (heap.size) {
    const t = heap.pop();
    order.push(t);
    for (let k = 0; k < 3; k++) {
      const opposite = halfedges[3 * t + k];
      if (opposite < 0) continue;
      const n = Math.floor(opposite / 3);
      if (seen[n]) continue;
      seen[n] = 1;
      downhill[n] = t;
      height[n] = Math.max(height[n], height[t] + 1e-5);
      heap.push(n);
    }
  }

  const flow = new Float32Array(count);
  for (let i = order.length - 1; i >= 0; i--) {
    const t = order[i];
    if (atSea[t]) continue;
    flow[t] += clamp(0.75 + 0.9 * weather(cx[t] / 900, cy[t] / 900), 0.12, 2);
    if (downhill[t] >= 0) flow[downhill[t]] += flow[t];
  }

  const enough = random.float(30, 42);
  const isRiver = t => !atSea[t] && flow[t] >= enough;
  const upstream = new Uint8Array(count);
  for (let t = 0; t < count; t++) if (isRiver(t) && downhill[t] >= 0) upstream[downhill[t]] = 1;
  const paths = [];
  const wet = new Uint8Array(REGIONS);
  for (let t = 0; t < count; t++) {
    if (!isRiver(t)) continue;
    for (let k = 0; k < 3; k++) wet[triangles[3 * t + k]] = 1;
    const next = downhill[t];
    if (next < 0) continue;
    const inLake = [0, 1, 2].every(k => lake[triangles[3 * t + k]]);
    if (inLake) continue;
    paths.push({ points: [[cx[t], cy[t]], [cx[next], cy[next]]], flow: flow[t], source: !upstream[t], from: t, to: next, mouth: atSea[next] });
  }
  return { paths: joinRivers(paths), wet };
}

/** Turn single steps downhill into long rivers, each with a width to match. */
function joinRivers(steps) {
  const from = new Map(steps.map(s => [s.from, s]));
  const biggestInto = new Map();
  for (const s of steps) {
    const rival = biggestInto.get(s.to);
    if (!rival || s.flow > rival.flow) biggestInto.set(s.to, s);
  }
  const rivers = [];
  for (const s of steps) {
    if (biggestInto.has(s.from)) continue; // not a source
    const points = [s.points[0]];
    const flows = [s.flow];
    let step = s;
    while (step) {
      points.push(step.points[1]);
      flows.push(step.flow);
      const next = from.get(step.to);
      if (!next || biggestInto.get(step.to) !== step) break; // the sea, or a bigger river
      step = next;
    }
    rivers.push({ points, flows });
  }
  return rivers.filter(river => river.points.length > 3);
}

function seeWhatGrows(random, weather, xs, ys, neighbors, elevation, ocean, lake, rivers) {
  const damp = new Float32Array(REGIONS).fill(-1);
  const queue = [];
  for (let r = 0; r < REGIONS; r++) {
    if (!ocean[r] && (lake[r] || rivers.wet[r])) { damp[r] = 0; queue.push(r); }
  }
  for (let q = 0; q < queue.length; q++) {
    for (const n of neighbors[queue[q]]) {
      if (damp[n] < 0 && !ocean[n]) { damp[n] = damp[queue[q]] + 1; queue.push(n); }
    }
  }
  const moisture = new Float32Array(REGIONS);
  const land = [];
  for (let r = 0; r < REGIONS; r++) {
    if (ocean[r]) continue;
    land.push(r);
    const near = damp[r] < 0 ? 0 : 1 / (1 + 0.35 * damp[r]);
    moisture[r] = near * 0.55 + 0.75 * weather.fbm(xs[r] / 1150 + 9, ys[r] / 1150, 3) + 0.12 * hashUnit(r, 7);
  }
  const thirst = random.float(-0.03, 0.05);
  land.slice().sort((a, b) => moisture[a] - moisture[b]).forEach((r, i) => {
    moisture[r] = clamp(i / land.length + thirst, 0, 1);
  });

  const north = random.float(-0.02, 0.08);
  const south = random.float(0.98, 1.1);
  const tilt = random.float(-0.09, 0.09);
  const temperature = new Float32Array(REGIONS);
  const biome = new Uint8Array(REGIONS);
  for (let r = 0; r < REGIONS; r++) {
    const t = lerp(north, south, ys[r] / MAP_SIZE) + tilt * (xs[r] / MAP_SIZE * 2 - 1) +
      0.07 * weather(xs[r] / 700, ys[r] / 700 + 50) - 0.42 * Math.max(0, elevation[r]) ** 1.3;
    temperature[r] = t;
    if (ocean[r]) biome[r] = B.ocean;
    else if (lake[r]) biome[r] = t < 0.08 ? B.glacier : B.lake;
    else biome[r] = grows(t, moisture[r], elevation[r], damp[r], weather(xs[r] / 420 - 20, ys[r] / 420));
  }
  return { biome, temperature, moisture };
}

/** The biome table of mapgen2, plus mountains that look like mountains. */
function grows(temperature, moisture, elevation, damp, whim) {
  if (elevation > 0.64) {
    if (temperature < 0.1 && elevation < 0.8) return moisture > 0.4 ? B.snow : B.mountain;
    return B.mountain;
  }
  if (elevation < 0.2 && damp >= 0 && damp <= 2 && whim > 0.32 && temperature > 0.25) return B.marsh;
  if (temperature < 0.2) {
    if (moisture > 0.5) return B.snow;
    if (moisture > 0.24) return B.tundra;
    return moisture > 0.1 ? B.wasteland : B.mountain;
  }
  if (temperature < 0.4) {
    if (moisture > 0.52) return B.taiga;
    return moisture > 0.26 ? B.shrubland : B.temperate_desert;
  }
  if (temperature < 0.68) {
    if (moisture > 0.85) return B.temperate_rain_forest;
    if (moisture > 0.52) return B.temperate_deciduous_forest;
    return moisture > 0.18 ? B.grassland : B.temperate_desert;
  }
  if (moisture > 0.7) return B.tropical_rain_forest;
  if (moisture > 0.36) return B.tropical_seasonal_forest;
  return moisture > 0.2 ? B.grassland : B.subtropical_desert;
}

/** Steps (in cells) from each cell to the nearest cell across the waterline. */
export function distanceToShore(grid) {
  const far = 1e6;
  const d = new Float32Array(GRID * GRID).fill(far);
  for (let j = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++) {
      const c = j * GRID + i;
      const sea = isSea(grid[c]);
      if ((i > 0 && isSea(grid[c - 1]) !== sea) || (i < GRID - 1 && isSea(grid[c + 1]) !== sea) ||
          (j > 0 && isSea(grid[c - GRID]) !== sea) || (j < GRID - 1 && isSea(grid[c + GRID]) !== sea)) d[c] = 0.5;
    }
  }
  return spread(d, GRID, GRID);
}

/** Two-pass chamfer distance transform, in place. */
export function spread(d, width, height) {
  const diagonal = Math.SQRT2;
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      const c = j * width + i;
      let v = d[c];
      if (i > 0) v = Math.min(v, d[c - 1] + 1);
      if (j > 0) {
        v = Math.min(v, d[c - width] + 1);
        if (i > 0) v = Math.min(v, d[c - width - 1] + diagonal);
        if (i < width - 1) v = Math.min(v, d[c - width + 1] + diagonal);
      }
      d[c] = v;
    }
  }
  for (let j = height - 1; j >= 0; j--) {
    for (let i = width - 1; i >= 0; i--) {
      const c = j * width + i;
      let v = d[c];
      if (i < width - 1) v = Math.min(v, d[c + 1] + 1);
      if (j < height - 1) {
        v = Math.min(v, d[c + width] + 1);
        if (i < width - 1) v = Math.min(v, d[c + width + 1] + diagonal);
        if (i > 0) v = Math.min(v, d[c + width - 1] + diagonal);
      }
      d[c] = v;
    }
  }
  return d;
}

function drawRivers(grid, rivers) {
  for (const { points } of rivers) {
    for (let p = 1; p < points.length; p++) {
      const [x0, y0] = points[p - 1];
      const [x1, y1] = points[p];
      const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (CELL / 2));
      for (let s = 0; s <= steps; s++) {
        const i = Math.floor(lerp(x0, x1, s / steps) / CELL);
        const j = Math.floor(lerp(y0, y1, s / steps) / CELL);
        for (const [di, dj] of [[0, 0], [1, 0], [0, 1]]) {
          const c = (j + dj) * GRID + i + di;
          if (c >= 0 && c < grid.length && !isSea(grid[c]) && grid[c] !== B.lake && grid[c] !== B.glacier) grid[c] = B.river;
        }
      }
    }
  }
}

/** Number each separate piece of land, and say how much of it is mainland. */
export function labelLands(grid) {
  const land = new Uint16Array(GRID * GRID);
  const sizes = [0];
  const queue = new Int32Array(GRID * GRID);
  for (let start = 0; start < grid.length; start++) {
    if (land[start] || isSea(grid[start])) continue;
    const label = sizes.length;
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    land[start] = label;
    while (head < tail) {
      const c = queue[head++];
      const i = c % GRID;
      for (const n of [i > 0 ? c - 1 : -1, i < GRID - 1 ? c + 1 : -1, c - GRID, c + GRID]) {
        if (n >= 0 && n < grid.length && !land[n] && !isSea(grid[n])) { land[n] = label; queue[tail++] = n; }
      }
    }
    sizes.push(tail);
  }
  const total = sizes.reduce((a, b) => a + b, 0);
  return { land, landSizes: sizes, mainland: Math.max(...sizes) / total };
}

/** A small binary heap of indices, ordered by a table of values. */
export class Heap {
  constructor(values) {
    this.values = values;
    this.items = [];
  }

  get size() { return this.items.length; }

  push(item) {
    const { items, values } = this;
    const value = values[item];
    let i = items.length;
    items.push(item);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (values[items[parent]] <= value) break;
      items[i] = items[parent];
      i = parent;
    }
    items[i] = item;
  }

  pop() {
    const { items, values } = this;
    const top = items[0];
    const last = items.pop();
    if (items.length) {
      const value = values[last];
      let i = 0;
      for (;;) {
        let child = 2 * i + 1;
        if (child >= items.length) break;
        if (child + 1 < items.length && values[items[child + 1]] < values[items[child]]) child++;
        if (values[items[child]] >= value) break;
        items[i] = items[child];
        i = child;
      }
      items[i] = last;
    }
    return top;
  }
}
