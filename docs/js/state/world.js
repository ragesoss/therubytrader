import { raiseIsland, Island, GRID, distanceToShore, labelLands } from '../utilities/island.js';
import { Random, hashString } from '../utilities/random.js';
import { placeTowns, placeDungeons } from '../utilities/town_placer.js';
import { Reach } from '../utilities/paths.js';
import { BIOME_KEYS } from '../concepts/biome.js';
import { FIRST_ISLE } from '../concepts/namesakes.js';

export const SEA_RANGE = 1100;

/** An isle, the places on it, and the ways between them. */
export class World {
  constructor(name, island) {
    this.name = name;
    this.island = island;
    const random = new Random(hashString(`${name} towns`));
    this.towns = placeTowns(island, random);
    this.dungeons = placeDungeons(island, this.towns, random);
    this.reaches = new Map();
  }

  /** Everywhere within reach of a place, by land or by sea. Kept, because it's slow to work out. */
  reach(place, limit, { bySea = false, wayfinder = false } = {}) {
    const key = `${place.name}/${bySea ? 'sea' : `${Math.ceil(limit / 50)}${wayfinder ? '+' : ''}`}`;
    if (!this.reaches.has(key)) {
      if (this.reaches.size > 24) this.reaches.delete(this.reaches.keys().next().value);
      this.reaches.set(key, new Reach(this.island, place.x, place.y, { limit: bySea ? SEA_RANGE : limit, bySea, wayfinder }));
    }
    return this.reaches.get(key);
  }

  biomeAt(x, y) { return BIOME_KEYS[this.island.indexAt(x, y)]; }

  /** On the same piece of land, or somewhere a ship could call. */
  connected(a, b) {
    const label = place => this.island.land[Math.floor(place.y / 8) * GRID + Math.floor(place.x / 8)];
    return label(a) === label(b) || (a.harbour && b.harbour) || b.harbour;
  }
}

/** The isle everyone landed on in 2019, from its biomes, run-length encoded. */
export function readFirstIsle(bytes) {
  const grid = new Uint8Array(GRID * GRID);
  let at = 0;
  for (let i = 0; i < bytes.length; i += 2) {
    grid.fill(bytes[i + 1], at, at + bytes[i] + 1);
    at += bytes[i] + 1;
  }
  const counts = new Uint32Array(BIOME_KEYS.length);
  for (const biome of grid) counts[biome]++;
  return new Island({ seed: FIRST_ISLE, grid, counts, shore: distanceToShore(grid), rivers: [], ...labelLands(grid) });
}

let latest = null;

/** @param {() => Promise<Uint8Array>} fetchFirst how to get at the first isle's biomes */
export async function findWorld(name, fetchFirst) {
  if (latest?.name === name) return latest;
  const island = name === FIRST_ISLE ? readFirstIsle(await fetchFirst()) : raiseIsland(name);
  latest = new World(name, island);
  return latest;
}
