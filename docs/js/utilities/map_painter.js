import { BIOMES, BIOME_KEYS, B, isSea } from '../concepts/biome.js';
import { MAP_SIZE, GRID, CELL, spread } from './island.js';
import { Random, hashString, hashUnit } from './random.js';
import { makeNoise, clamp, lerp, smoothstep } from './noise.js';

// Paints an isle the way a ship's cartographer might: washes of colour first,
// then the coast and rivers in ink, then a small drawing for whatever grows.

const INK = '#1e1b33';
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

// The biome colours, eased slightly towards each other so they sit as washes.
const WASH = BIOME_KEYS.map(key => rgb(BIOMES[key].color));
WASH[B.mountain] = rgb('#807c78');
WASH[B.wasteland] = rgb('#969088');
WASH[B.snow] = rgb('#eef0f2');
WASH[B.glacier] = rgb('#c3ecf2');
WASH[B.marsh] = rgb('#4d7d72');
WASH[B.tropical_rain_forest] = rgb('#3f7f58');
WASH[B.lake] = rgb('#41719f');

const SAND = rgb('#cdb68c');
const SEA_FAR = rgb('#3c3c70');
const SEA_NEAR = rgb('#565b94');

const breathe = () => new Promise(resolve => setTimeout(resolve, 0));

/** @returns {Promise<HTMLCanvasElement>} the finished map, `size` pixels square */
export async function paintIsland(island, { size = 3072, wash = 1280, report = () => {} } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ink = canvas.getContext('2d');

  report('The cartographer mixes the colours…');
  await breathe();
  const { shore, pond } = await layWashes(island, wash, ink, size);

  report('The coast is inked…');
  await breathe();
  ink.setTransform(size / MAP_SIZE, 0, 0, size / MAP_SIZE, 0, 0);
  drawWaterLines(ink, shore, wash);
  drawRivers(ink, island);
  drawLakes(ink, pond, wash);
  drawCoast(ink, shore, wash);

  report('Mountains are drawn, one by one…');
  await breathe();
  drawFeatures(ink, island);
  await breathe();
  addGrain(ink, size, island.seed);
  return canvas;
}

async function layWashes(island, P, ink, size) {
  const { regions, regionGrid, ripple } = island;
  const { xs, ys, biome } = regions;
  const across = Math.round(Math.sqrt(xs.length));
  const spacing = MAP_SIZE / across;
  const step = MAP_SIZE / P;
  const tint = makeNoise(hashString(island.seed + ' tint'));
  const height = smoothHeights(regions.elevation, regionGrid);

  const nearest = new Uint16Array(P * P);
  const second = new Uint16Array(P * P);
  const gap = new Float32Array(P * P); // how close a call it was between the two
  const nudgeX = sampleField(P, (x, y) => 21 * ripple(x / 150, y / 150) + 9 * ripple(x / 150 * 2.7 + 40, y / 150 * 2.7) + 4 * ripple(x / 150 * 7, y / 150 * 7 + 90));
  const nudgeY = sampleField(P, (x, y) => 21 * ripple(x / 150 + 71, y / 150 - 33) + 9 * ripple(x / 150 * 2.7, y / 150 * 2.7 + 57) + 4 * ripple(x / 150 * 7 - 44, y / 150 * 7));

  for (let j = 0; j < P; j++) {
    if (j % 128 === 127) await breathe();
    for (let i = 0; i < P; i++) {
      const c = j * P + i;
      const x = (i + 0.5) * step + nudgeX[c];
      const y = (j + 0.5) * step + nudgeY[c];
      const ci = clamp(Math.floor(x / spacing), 0, across - 1);
      const cj = clamp(Math.floor(y / spacing), 0, across - 1);
      let best = Infinity;
      let next = Infinity;
      let bestAt = 0;
      let nextAt = 0;
      for (let q = Math.max(0, cj - 1); q <= Math.min(across - 1, cj + 1); q++) {
        for (let p = Math.max(0, ci - 1); p <= Math.min(across - 1, ci + 1); p++) {
          const r = q * across + p;
          const dx = xs[r] - x;
          const dy = ys[r] - y;
          const d = dx * dx + dy * dy;
          if (d < best) { next = best; nextAt = bestAt; best = d; bestAt = r; } else if (d < next) { next = d; nextAt = r; }
        }
      }
      nearest[c] = bestAt;
      second[c] = nextAt;
      gap[c] = Math.sqrt(next) - Math.sqrt(best);
    }
  }

  const sea = new Uint8Array(P * P);
  const lake = new Uint8Array(P * P);
  for (let c = 0; c < sea.length; c++) {
    const b = biome[nearest[c]];
    sea[c] = isSea(b) ? 1 : 0;
    lake[c] = b === B.lake || b === B.glacier ? 1 : 0;
  }
  const shore = distanceFrom(sea, P);
  const pond = distanceFrom(lake, P);
  await breathe();

  const image = new ImageData(P, P);
  const px = image.data;
  const at = (i, j) => sampleBilinear(height, GRID, (i + 0.5) * step / CELL - 0.5, (j + 0.5) * step / CELL - 0.5);
  for (let j = 0; j < P; j++) {
    if (j % 128 === 127) await breathe();
    for (let i = 0; i < P; i++) {
      const c = j * P + i;
      const x = i * step;
      const y = j * step;
      const pigment = tint(x / 260, y / 260) * 0.6 + tint(x / 70 + 9, y / 70) * 0.4;
      let r;
      let g;
      let b;
      if (sea[c]) {
        const depth = smoothstep(0, 230, -shore[c]);
        const k = 1 + 0.035 * pigment;
        r = lerp(SEA_NEAR[0], SEA_FAR[0], depth) * k;
        g = lerp(SEA_NEAR[1], SEA_FAR[1], depth) * k;
        b = lerp(SEA_NEAR[2], SEA_FAR[2], depth) * k;
      } else {
        const one = biome[nearest[c]];
        const two = biome[second[c]];
        const a = WASH[one];
        r = a[0]; g = a[1]; b = a[2];
        if (one !== two && !isSea(two)) {
          // Neighbouring washes bleed into one another, and pool at the edge.
          const w = WASH[two];
          const t = one === B.lake || two === B.lake ? 0 : 0.5 * (1 - smoothstep(0, 13, gap[c]));
          r = lerp(r, w[0], t); g = lerp(g, w[1], t); b = lerp(b, w[2], t);
        }
        if (one === B.lake || one === B.glacier) {
          const edge = one !== two ? smoothstep(0, 10, gap[c]) : 1;
          const k = lerp(0.8, 1, edge) * (1 + 0.04 * pigment);
          r *= k; g *= k; b *= k;
        } else {
          const e = 1.2;
          const dx = at(i + e, j) - at(i - e, j);
          const dy = at(i, j + e) - at(i, j - e);
          const light = clamp((-dx - dy) * 5.2, -0.3, 0.26);
          const k = (1 + light) * (1 + 0.075 * pigment) * (1.02 - 0.05 * hashUnit(nearest[c], 3));
          r *= k; g *= k; b *= k;
          if (shore[c] < 16) {
            const t = 0.85 * (1 - smoothstep(3, 14, shore[c]));
            r = lerp(r, SAND[0], t); g = lerp(g, SAND[1], t); b = lerp(b, SAND[2], t);
          }
        }
      }
      px[4 * c] = r; px[4 * c + 1] = g; px[4 * c + 2] = b; px[4 * c + 3] = 255;
    }
  }
  const small = document.createElement('canvas');
  small.width = small.height = P;
  small.getContext('2d').putImageData(image, 0, 0);
  ink.imageSmoothingQuality = 'high';
  ink.drawImage(small, 0, 0, size, size);
  return { shore, pond };
}

/** How far each pixel is from the edge of a mask, in leagues; negative inside. */
function distanceFrom(mask, P) {
  const step = MAP_SIZE / P;
  const d = new Float32Array(P * P).fill(1e6);
  for (let j = 1; j < P - 1; j++) {
    for (let i = 1; i < P - 1; i++) {
      const c = j * P + i;
      if (mask[c] !== mask[c - 1] || mask[c] !== mask[c + 1] || mask[c] !== mask[c - P] || mask[c] !== mask[c + P]) d[c] = 0.5;
    }
  }
  spread(d, P, P);
  for (let c = 0; c < d.length; c++) d[c] *= mask[c] ? -step : step;
  return d;
}

/** Work out slow-changing noise on a coarse lattice and interpolate. */
function sampleField(P, f) {
  const coarse = P >> 1;
  const scale = MAP_SIZE / coarse;
  const values = new Float32Array((coarse + 2) * (coarse + 2));
  for (let j = 0; j < coarse + 2; j++) {
    for (let i = 0; i < coarse + 2; i++) values[j * (coarse + 2) + i] = f((i - 0.5) * scale, (j - 0.5) * scale);
  }
  const out = new Float32Array(P * P);
  for (let j = 0; j < P; j++) {
    const v = (j + 0.5) / 2 + 0.5;
    const j0 = Math.floor(v);
    const fy = v - j0;
    for (let i = 0; i < P; i++) {
      const u = (i + 0.5) / 2 + 0.5;
      const i0 = Math.floor(u);
      const fx = u - i0;
      const o = j0 * (coarse + 2) + i0;
      const p = o + coarse + 2;
      out[j * P + i] = (values[o] * (1 - fx) + values[o + 1] * fx) * (1 - fy) + (values[p] * (1 - fx) + values[p + 1] * fx) * fy;
    }
  }
  return out;
}

function smoothHeights(elevation, regionGrid) {
  let h = new Float32Array(GRID * GRID);
  for (let c = 0; c < h.length; c++) h[c] = Math.max(0, elevation[regionGrid[c]]);
  for (const radius of [2, 2, 1]) h = blur(h, radius);
  return h;
}

function blur(source, radius) {
  const width = 2 * radius + 1;
  const middle = new Float32Array(source.length);
  const out = new Float32Array(source.length);
  for (let j = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++) {
      let sum = 0;
      for (let k = -radius; k <= radius; k++) sum += source[j * GRID + clamp(i + k, 0, GRID - 1)];
      middle[j * GRID + i] = sum / width;
    }
  }
  for (let j = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++) {
      let sum = 0;
      for (let k = -radius; k <= radius; k++) sum += middle[clamp(j + k, 0, GRID - 1) * GRID + i];
      out[j * GRID + i] = sum / width;
    }
  }
  return out;
}

function sampleBilinear(field, width, u, v) {
  const i = clamp(Math.floor(u), 0, width - 2);
  const j = clamp(Math.floor(v), 0, width - 2);
  const fx = clamp(u - i, 0, 1);
  const fy = clamp(v - j, 0, 1);
  const o = j * width + i;
  return (field[o] * (1 - fx) + field[o + 1] * fx) * (1 - fy) + (field[o + width] * (1 - fx) + field[o + width + 1] * fx) * fy;
}

/** Follow a level of the shore-distance field as smooth closed lines. */
export function contours(field, P, level) {
  const step = MAP_SIZE / P;
  const segments = new Map(); // start edge -> end edge
  const point = new Map();
  const horizontal = (i, j) => 2 * (j * P + i);
  const vertical = (i, j) => 2 * (j * P + i) + 1;
  const cross = (a, b) => (level - a) / (b - a);
  for (let j = 0; j < P - 1; j++) {
    for (let i = 0; i < P - 1; i++) {
      const o = j * P + i;
      const nw = field[o];
      const ne = field[o + 1];
      const sw = field[o + P];
      const se = field[o + P + 1];
      const code = (nw > level ? 8 : 0) | (ne > level ? 4 : 0) | (se > level ? 2 : 0) | (sw > level ? 1 : 0);
      if (code === 0 || code === 15) continue;
      const top = horizontal(i, j);
      const bottom = horizontal(i, j + 1);
      const left = vertical(i, j);
      const right = vertical(i + 1, j);
      const mark = (edge, x, y) => { if (!point.has(edge)) point.set(edge, [(x + 0.5) * step, (y + 0.5) * step]); };
      const link = (from, to) => segments.set(from, to);
      if ((nw > level) !== (ne > level)) mark(top, i + cross(nw, ne), j);
      if ((sw > level) !== (se > level)) mark(bottom, i + cross(sw, se), j + 1);
      if ((nw > level) !== (sw > level)) mark(left, i, j + cross(nw, sw));
      if ((ne > level) !== (se > level)) mark(right, i + 1, j + cross(ne, se));
      // Keep the high ground on the right-hand side of every segment.
      switch (code) {
        case 1: link(bottom, left); break;
        case 2: link(right, bottom); break;
        case 3: link(right, left); break;
        case 4: link(top, right); break;
        case 5: link(top, left); link(bottom, right); break;
        case 6: link(top, bottom); break;
        case 7: link(top, left); break;
        case 8: link(left, top); break;
        case 9: link(bottom, top); break;
        case 10: link(left, bottom); link(right, top); break;
        case 11: link(right, top); break;
        case 12: link(left, right); break;
        case 13: link(bottom, right); break;
        case 14: link(left, bottom); break;
      }
    }
  }
  const lines = [];
  while (segments.size) {
    const [start] = segments.keys();
    const line = [];
    let edge = start;
    while (segments.has(edge)) {
      line.push(point.get(edge));
      const next = segments.get(edge);
      segments.delete(edge);
      edge = next;
    }
    line.closed = edge === start;
    if (!line.closed) line.push(point.get(edge));
    if (line.length > 6) lines.push(line);
  }
  return lines;
}

function traceSmooth(ink, line, stride = 1) {
  const points = stride === 1 ? line : line.filter((_, i) => i % stride === 0);
  const n = points.length;
  if (n < 3) return;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if (line.closed) {
    ink.moveTo(...mid(points[n - 1], points[0]));
    for (let i = 0; i < n; i++) ink.quadraticCurveTo(...points[i], ...mid(points[i], points[(i + 1) % n]));
    ink.closePath();
  } else {
    ink.moveTo(...points[0]);
    for (let i = 1; i < n - 1; i++) ink.quadraticCurveTo(...points[i], ...mid(points[i], points[i + 1]));
    ink.lineTo(...points[n - 1]);
  }
}

function drawWaterLines(ink, shore, P) {
  const smooth = shore.slice();
  // Take the corners off, more so further out, where the swell would.
  ink.lineJoin = 'round';
  const bands = [[-13, 0.42, 2.2], [-28, 0.3, 2], [-46, 0.21, 1.8], [-67, 0.14, 1.6], [-92, 0.085, 1.5]];
  for (const [level, alpha, width] of bands) {
    ink.beginPath();
    for (const line of contours(smooth, P, level)) traceSmooth(ink, line, level < -40 ? 5 : 3);
    ink.strokeStyle = `rgba(196, 200, 240, ${alpha})`;
    ink.lineWidth = width;
    ink.stroke();
  }
}

function drawCoast(ink, shore, P) {
  ink.beginPath();
  for (const line of contours(shore, P, 0)) traceSmooth(ink, line, 2);
  ink.lineJoin = 'round';
  ink.strokeStyle = 'rgba(30, 27, 51, 0.28)';
  ink.lineWidth = 11;
  ink.stroke();
  ink.strokeStyle = INK;
  ink.lineWidth = 3;
  ink.stroke();
}

function drawLakes(ink, pond, P) {
  const edge = contours(pond, P, 0);
  if (!edge.length) return;
  ink.lineJoin = 'round';
  ink.beginPath();
  for (const line of edge) traceSmooth(ink, line, 2);
  ink.fillStyle = `rgba(${WASH[B.lake].join()}, 0.35)`;
  ink.fill();
  ink.strokeStyle = 'rgba(30, 27, 51, 0.22)';
  ink.lineWidth = 9;
  ink.stroke();
  ink.strokeStyle = INK;
  ink.lineWidth = 2.4;
  ink.stroke();
  ink.beginPath();
  for (const line of contours(pond, P, -10)) traceSmooth(ink, line, 3);
  ink.strokeStyle = 'rgba(206, 226, 246, 0.4)';
  ink.lineWidth = 1.8;
  ink.stroke();
}

function drawRivers(ink, island) {
  ink.lineCap = 'round';
  ink.lineJoin = 'round';
  const passes = [['rgba(26, 40, 78, 0.75)', 2.6], ['#4b86b4', 0]];
  for (const [color, extra] of passes) {
    ink.strokeStyle = color;
    for (const { points, flows } of island.rivers) {
      for (let p = 0; p < points.length; p++) {
        const a = points[p - 1] || points[0];
        const b = points[p];
        const c = points[p + 1] || b;
        ink.lineWidth = clamp(Math.sqrt(flows[p]) * 0.42, 1.8, 11) + extra;
        ink.beginPath();
        ink.moveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
        ink.quadraticCurveTo(b[0], b[1], (b[0] + c[0]) / 2, (b[1] + c[1]) / 2);
        ink.stroke();
      }
    }
  }
}

// ---- Small drawings ------------------------------------------------------

function drawFeatures(ink, island) {
  const random = new Random(hashString(island.seed + ' pen'));
  const { xs, ys, biome, elevation, temperature, ocean } = island.regions;
  const marks = [];
  const nearRiver = new Set();
  for (const { points } of island.rivers) for (const [x, y] of points) nearRiver.add(`${Math.round(x / 26)},${Math.round(y / 26)}`);
  const clear = (x, y, tall = 0) => {
    for (let dy = 0; dy <= tall; dy += 14) {
      const b = island.indexAt(x, y - dy);
      if (isSea(b) || b === B.lake || b === B.river) return false;
    }
    const kx = Math.round(x / 26);
    const ky = Math.round(y / 26);
    return !nearRiver.has(`${kx},${ky}`);
  };
  const scatter = (r, count, kind, options = {}) => {
    for (let k = 0; k < count; k++) {
      const x = xs[r] + random.float(-27, 27);
      const y = ys[r] + random.float(-27, 27);
      if (clear(x, y, options.tall)) marks.push({ x, y, kind, size: random.float(0.8, 1.2), flip: random.chance(0.5), turn: random.roll(), ...options });
    }
  };
  for (let r = 0; r < xs.length; r++) {
    if (ocean[r]) continue;
    const e = elevation[r];
    const cold = temperature[r] < 0.24;
    switch (biome[r]) {
      case B.mountain:
        scatter(r, random.between(1, 2), 'peak', { tall: 40, size: 0.62 + 0.75 * e + random.float(-0.12, 0.12), cold });
        break;
      case B.snow:
        if (e > 0.5) scatter(r, 1, 'peak', { tall: 40, size: 0.5 + 0.6 * e, cold: true });
        else { scatter(r, random.between(0, 1), 'drift'); if (random.chance(0.25)) scatter(r, 1, 'pine', { tall: 14, snowy: true }); }
        break;
      case B.glacier: scatter(r, 1, 'drift'); break;
      case B.taiga: scatter(r, random.between(2, 4), 'pine', { tall: 14, snowy: temperature[r] < 0.22 }); break;
      case B.temperate_rain_forest: scatter(r, random.between(3, 5), random.chance(0.45) ? 'pine' : 'oak', { tall: 14, shade: '#2f6b46' }); break;
      case B.temperate_deciduous_forest: scatter(r, random.between(2, 4), 'oak', { tall: 14, shade: '#4c7a44' }); break;
      case B.tropical_rain_forest: scatter(r, random.between(4, 6), random.chance(0.3) ? 'palm' : 'oak', { tall: 14, shade: '#256648' }); break;
      case B.tropical_seasonal_forest: scatter(r, random.between(1, 3), random.chance(0.4) ? 'palm' : 'oak', { tall: 14, shade: '#3f7f35' }); break;
      case B.marsh: scatter(r, random.between(1, 3), 'reeds'); break;
      case B.grassland: scatter(r, random.between(0, 2), 'grass'); if (random.chance(0.05)) scatter(r, 1, 'oak', { tall: 14, shade: '#5c8a45' }); break;
      case B.shrubland: scatter(r, random.between(1, 2), 'shrub'); break;
      case B.temperate_desert: scatter(r, random.between(0, 1), 'grass', { dry: true }); break;
      case B.subtropical_desert: scatter(r, random.between(0, 1), 'dune'); if (random.chance(0.05)) scatter(r, 1, 'palm', { tall: 14 }); break;
      case B.tundra: scatter(r, random.between(0, 1), random.chance(0.5) ? 'grass' : 'stones', { dry: true }); break;
      case B.wasteland: scatter(r, random.between(0, 2), random.chance(0.2) ? 'snag' : 'stones', { tall: 8 }); break;
    }
    if (e > 0.46 && ![B.mountain, B.snow, B.lake, B.glacier].includes(biome[r]) && random.chance(0.75)) {
      scatter(r, 1, 'hill', { tall: 14, size: 0.7 + 0.7 * e, wash: WASH[biome[r]] });
    }
  }
  marks.sort((a, b) => a.y - b.y);
  ink.lineJoin = 'round';
  ink.lineCap = 'round';
  for (const mark of marks) {
    ink.save();
    ink.translate(mark.x, mark.y);
    ink.scale(mark.size * (mark.flip && !['peak', 'hill'].includes(mark.kind) ? -1 : 1), mark.size);
    DRAWINGS[mark.kind](ink, mark);
    ink.restore();
  }
}

const shape = (ink, points) => {
  ink.beginPath();
  points.forEach(([x, y], i) => (i ? ink.lineTo(x, y) : ink.moveTo(x, y)));
};

const DRAWINGS = {
  peak(ink, { turn, cold }) {
    const lean = (turn - 0.5) * 12;
    const top = [lean, -46 - turn * 9];
    const left = [-30 - turn * 5, 5];
    const right = [30 + (1 - turn) * 6, 5];
    const spur = [lean * 0.4 + 5, -14];
    // the lit side, then the side in shadow
    shape(ink, [left, [-20, -14], [-13, -20 - turn * 6], top, spur, [-3, 7]]);
    ink.fillStyle = cold ? '#dfe3ea' : '#b9b2a8';
    ink.fill();
    shape(ink, [top, [12 + lean * 0.5, -28], [18, -22 + turn * 5], right, [-3, 7], spur]);
    ink.fillStyle = cold ? '#8d93ab' : '#635d66';
    ink.fill();
    if (cold || turn > 0.45) {
      const cap = -30 - turn * 3;
      shape(ink, [top, [lean + 7, -36], [lean + 4, cap - 2], [lean, cap + 5], [lean - 4, cap - 1], [lean - 9, cap + 5], [lean - 8, -37]]);
      ink.fillStyle = '#f5f4f1';
      ink.fill();
    }
    ink.strokeStyle = INK;
    ink.lineWidth = 2.3;
    shape(ink, [left, [-20, -14], [-13, -20 - turn * 6], top, [12 + lean * 0.5, -28], [18, -22 + turn * 5], right]);
    ink.stroke();
    ink.lineWidth = 1.3;
    shape(ink, [top, [lean * 0.7 + 4, -28], spur, [1, -4]]);
    ink.stroke();
    ink.beginPath();
    for (let k = 0; k < 3; k++) { ink.moveTo(12 + k * 5, -20 + k * 7); ink.lineTo(8 + k * 5, -8 + k * 5); }
    ink.globalAlpha = 0.6;
    ink.stroke();
  },
  hill(ink, { wash, turn }) {
    const w = 24 + turn * 8;
    const h = 13 + turn * 6;
    ink.beginPath();
    ink.moveTo(-w, 3);
    ink.quadraticCurveTo(-w * 0.35, -h * 1.7, w, 3);
    ink.closePath();
    ink.fillStyle = `rgb(${wash.map(v => Math.min(255, v * 1.07)).join()})`;
    ink.fill();
    ink.beginPath();
    ink.moveTo(-w * 0.1, -h * 0.82);
    ink.quadraticCurveTo(w * 0.3, -h * 0.5, w, 3);
    ink.quadraticCurveTo(w * 0.3, 3, w * 0.12, 2);
    ink.quadraticCurveTo(w * 0.2, -h * 0.3, -w * 0.1, -h * 0.82);
    ink.fillStyle = 'rgba(30, 27, 51, 0.2)';
    ink.fill();
    ink.beginPath();
    ink.moveTo(-w, 3);
    ink.quadraticCurveTo(-w * 0.35, -h * 1.7, w, 3);
    ink.strokeStyle = 'rgba(30, 27, 51, 0.62)';
    ink.lineWidth = 1.7;
    ink.stroke();
  },
  pine(ink, { turn, snowy }) {
    const h = 23 + turn * 6;
    ink.beginPath();
    ink.ellipse(4, 1, 9, 2.6, 0, 0, Math.PI * 2);
    ink.fillStyle = 'rgba(30, 27, 51, 0.22)';
    ink.fill();
    shape(ink, [[0, -h], [5, -h * 0.55], [3.4, -h * 0.55], [8, -2], [-8, -2], [-3.4, -h * 0.55], [-5, -h * 0.55]]);
    ink.closePath();
    ink.fillStyle = snowy ? '#8fa79c' : turn > 0.5 ? '#54775a' : '#4a6c55';
    ink.fill();
    shape(ink, [[0, -h], [-5, -h * 0.55], [-3.4, -h * 0.55], [-8, -2], [-1.5, -2], [-0.5, -h * 0.5]]);
    ink.fillStyle = snowy ? 'rgba(255, 255, 255, 0.72)' : 'rgba(214, 222, 160, 0.27)';
    ink.fill();
    shape(ink, [[0, -h], [5, -h * 0.55], [3.4, -h * 0.55], [8, -2], [-8, -2], [-3.4, -h * 0.55], [-5, -h * 0.55]]);
    ink.closePath();
    ink.moveTo(0, -2);
    ink.lineTo(0, 2);
    ink.strokeStyle = 'rgba(30, 27, 51, 0.8)';
    ink.lineWidth = 1.2;
    ink.stroke();
  },
  oak(ink, { turn, shade = '#4c7a44' }) {
    const w = 8.5 + turn * 3;
    ink.beginPath();
    ink.ellipse(4, 1, w, 2.8, 0, 0, Math.PI * 2);
    ink.fillStyle = 'rgba(30, 27, 51, 0.22)';
    ink.fill();
    const crown = () => {
      ink.beginPath();
      ink.arc(-w * 0.55, -8, w * 0.62, Math.PI * 0.6, Math.PI * 1.55);
      ink.arc(0, -13, w * 0.72, Math.PI * 1.15, Math.PI * 1.95);
      ink.arc(w * 0.6, -8, w * 0.6, Math.PI * 1.45, Math.PI * 0.45);
      ink.closePath();
    };
    crown();
    ink.fillStyle = shade;
    ink.fill();
    ink.beginPath();
    ink.arc(-w * 0.35, -12, w * 0.5, 0, Math.PI * 2);
    ink.fillStyle = 'rgba(226, 232, 160, 0.27)';
    ink.fill();
    crown();
    ink.moveTo(0, -4);
    ink.lineTo(0, 1);
    ink.strokeStyle = 'rgba(30, 27, 51, 0.78)';
    ink.lineWidth = 1.2;
    ink.stroke();
  },
  palm(ink, { turn }) {
    ink.strokeStyle = 'rgba(48, 34, 30, 0.9)';
    ink.lineWidth = 1.8;
    ink.beginPath();
    ink.moveTo(0, 1);
    ink.quadraticCurveTo(1, -9, 4, -17);
    ink.stroke();
    ink.strokeStyle = turn > 0.5 ? '#1f5a3c' : '#2f6b3a';
    ink.lineWidth = 2.4;
    ink.beginPath();
    for (const [x, y, cx, cy] of [[-8, -14, -3, -22], [-5, -22, 0, -25], [13, -22, 8, -25], [16, -13, 12, -22], [7, -9, 9, -15], [-1, -9, 0, -15]]) {
      ink.moveTo(4, -17);
      ink.quadraticCurveTo(cx, cy, x, y);
    }
    ink.stroke();
  },
  reeds(ink) {
    ink.strokeStyle = 'rgba(22, 44, 48, 0.85)';
    ink.lineWidth = 1.5;
    ink.beginPath();
    for (const [x, h, lean] of [[-5, 9, -2], [-2, 13, -1], [1, 15, 0.5], [4, 12, 2], [7, 8, 3]]) {
      ink.moveTo(x, 0);
      ink.quadraticCurveTo(x, -h * 0.6, x + lean, -h);
    }
    ink.stroke();
    ink.strokeStyle = 'rgba(190, 218, 222, 0.55)';
    ink.beginPath();
    ink.moveTo(-13, 3); ink.lineTo(-3, 3);
    ink.moveTo(2, 4); ink.lineTo(14, 4);
    ink.stroke();
  },
  grass(ink, { dry }) {
    ink.strokeStyle = dry ? 'rgba(94, 84, 60, 0.65)' : 'rgba(38, 70, 40, 0.7)';
    ink.lineWidth = 1.4;
    ink.beginPath();
    for (const [x, h, lean] of [[-4, 5, -2.4], [-1, 8, -0.8], [2, 7, 1.4], [5, 4, 2.8]]) {
      ink.moveTo(x, 0);
      ink.lineTo(x + lean, -h);
    }
    ink.stroke();
  },
  shrub(ink, { turn }) {
    ink.beginPath();
    ink.arc(-3.5, -3.5, 4.2, Math.PI, 0);
    ink.arc(3.5, -3, 3.8, Math.PI, 0);
    ink.closePath();
    ink.fillStyle = turn > 0.5 ? '#6f805c' : '#7d8a62';
    ink.fill();
    ink.strokeStyle = 'rgba(30, 27, 51, 0.6)';
    ink.lineWidth = 1.1;
    ink.stroke();
  },
  dune(ink, { turn }) {
    ink.beginPath();
    ink.moveTo(-17, 2);
    ink.quadraticCurveTo(-6, -11 - turn * 4, 3, -5);
    ink.quadraticCurveTo(9, -1, 19, 2);
    ink.strokeStyle = 'rgba(108, 76, 48, 0.62)';
    ink.lineWidth = 1.6;
    ink.stroke();
    ink.beginPath();
    ink.moveTo(0, -6);
    ink.quadraticCurveTo(-3, -1, 2, 2.5);
    ink.lineWidth = 1.1;
    ink.stroke();
  },
  drift(ink) {
    ink.strokeStyle = 'rgba(120, 138, 172, 0.6)';
    ink.lineWidth = 1.5;
    ink.beginPath();
    ink.moveTo(-13, 0);
    ink.quadraticCurveTo(-4, -7, 6, -1);
    ink.moveTo(0, 3.5);
    ink.quadraticCurveTo(6, -1, 14, 3);
    ink.stroke();
  },
  stones(ink, { turn }) {
    ink.fillStyle = '#7b766f';
    ink.strokeStyle = 'rgba(30, 27, 51, 0.65)';
    ink.lineWidth = 1.1;
    for (const [x, y, w] of [[-5, 0, 4], [2, -1.5, 5 + turn * 2], [9, 1, 3]]) {
      shape(ink, [[x - w, y + 1], [x - w * 0.6, y - w * 0.8], [x + w * 0.3, y - w], [x + w, y + 1]]);
      ink.closePath();
      ink.fill();
      ink.stroke();
    }
  },
  snag(ink) {
    ink.strokeStyle = 'rgba(40, 32, 38, 0.85)';
    ink.lineWidth = 1.7;
    ink.beginPath();
    ink.moveTo(0, 1); ink.lineTo(1, -17);
    ink.moveTo(0.4, -8); ink.lineTo(-6, -14);
    ink.moveTo(0.7, -11); ink.lineTo(7, -18);
    ink.moveTo(-3, -11.2); ink.lineTo(-3, -16);
    ink.stroke();
  }
};

function addGrain(ink, size, seed) {
  const random = new Random(hashString(seed + ' grain'));
  const tile = document.createElement('canvas');
  tile.width = tile.height = 192;
  const context = tile.getContext('2d');
  const image = context.createImageData(192, 192);
  for (let c = 0; c < image.data.length; c += 4) {
    const v = random.between(0, 255);
    image.data[c] = image.data[c + 1] = image.data[c + 2] = v;
    image.data[c + 3] = 17;
  }
  context.putImageData(image, 0, 0);
  ink.save();
  ink.setTransform(1, 0, 0, 1, 0, 0);
  ink.globalCompositeOperation = 'overlay';
  ink.fillStyle = ink.createPattern(tile, 'repeat');
  ink.fillRect(0, 0, size, size);
  ink.restore();
}
