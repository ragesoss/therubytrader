import { findWorld } from './world.js';
import { paintIsland } from '../utilities/map_painter.js';
import { FIRST_ISLE } from '../concepts/namesakes.js';

// The slow things: raising an isle out of the sea, and having its map drawn.
// Each is done once, and kept until another isle is wanted.

const at = path => new URL(`../../media/isle/${path}`, import.meta.url).href;

async function fetchFirst() {
  const response = await fetch(at('biomes.rle'));
  if (!response.ok) throw new Error(`The first isle isn't there: ${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
}

export const raise = name => findWorld(name, fetchFirst);

/** The map the first isle came with, drawn by the generator that made it. */
async function firstMap(size) {
  const image = new Image();
  image.src = at('overworld.webp');
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d');
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, size, size);
  return canvas;
}

let drawn = null; // { name, canvas }

/** The whole map, as large as this device can comfortably hold. */
export async function drawMap(world, report) {
  if (drawn?.name === world.name) return drawn.canvas;
  drawn = null;
  const modest = Math.min(screen.width, screen.height) < 600 || (navigator.deviceMemory && navigator.deviceMemory < 4);
  const size = modest ? 2048 : 3072;
  const canvas = world.name === FIRST_ISLE ? await firstMap(size) : await paintIsland(world.island, { size, wash: modest ? 896 : 1280, report });
  drawn = { name: world.name, canvas };
  return canvas;
}

/** A quick sketch, to choose by. */
export const sketch = world => (world.name === FIRST_ISLE ? firstMap(640) : paintIsland(world.island, { size: 640, wash: 420 }));
