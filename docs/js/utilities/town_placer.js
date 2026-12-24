import { GRID, CELL } from './island.js';
import { Reach, nearestSea } from './paths.js';
import { BIOME_KEYS, B, isWater } from '../concepts/biome.js';
import { TOWN_NAMES, DUNGEON_NAMES } from '../concepts/namesakes.js';
import { GOODS, GOOD_KEYS } from '../concepts/goods.js';

const MIN_DISTANCE = 180;
export const BASE_RANGE = 550;

/** Every isle gets at least this many towns of each kind. */
const MIN_BIOME_COUNTS = {
  mountain: 3, river: 5, snow: 1, tundra: 2, taiga: 3, lake: 1, marsh: 2, coast: 10,
  tropical_rain_forest: 2, tropical_seasonal_forest: 2, subtropical_desert: 2, grassland: 5,
  shrubland: 2, temperate_desert: 2, temperate_deciduous_forest: 3, wasteland: 1
};

/** Put towns on an isle. Returns { key: { name, x, y, biome, population... } }. */
export function placeTowns(island, random) {
  let best = null;
  for (let attempt = 0; attempt < 6; attempt++) {
    const towns = scatterTowns(island, random);
    const near = neighborsOf(island, towns);
    const home = chooseHome(towns, near);
    const reached = canReach(home, near);
    const score = reached / towns.length;
    if (!best || score > best.score) best = { towns, near, home, score };
    if (score > 0.8 && near.get(home).length >= 4) break;
  }
  const { towns, near, home } = best;
  settle(island, random, towns, home, near);
  return Object.fromEntries(towns.map(town => [town.name, town]));
}

function scatterTowns(island, random) {
  const cells = {};
  for (const key of BIOME_KEYS) cells[key] = [];
  const everywhere = [];
  for (let c = 0; c < island.grid.length; c++) {
    const size = island.landSizes[island.land[c]];
    if (!island.land[c] || size < 90 || island.grid[c] === B.lake) continue;
    // A small islet can only be reached by sea.
    if (size < 4000 && island.shore[c] > 5) continue;
    cells[BIOME_KEYS[island.grid[c]]].push(c);
    everywhere.push(c);
  }
  // Nobody lives in a lake, but plenty of people live beside one.
  for (let c = 0; c < island.grid.length; c++) {
    if (island.grid[c] !== B.lake) continue;
    for (const n of [c - 3, c + 3, c - 3 * GRID, c + 3 * GRID]) {
      if (n >= 0 && n < island.grid.length && !isWater(island.grid[n]) && island.land[n]) cells.lake.push(n);
    }
  }
  const names = random.shuffle(Object.keys(TOWN_NAMES));
  const wanted = [];
  for (const [biome, n] of Object.entries(MIN_BIOME_COUNTS)) for (let i = 0; i < n; i++) wanted.push(biome);
  const towns = [];
  for (const name of names) {
    const biome = wanted[towns.length];
    const pool = biome && cells[biome].length > 20 ? cells[biome] : everywhere;
    const spot = findSpot(pool, towns, random);
    if (!spot) continue;
    const [x, y] = spot;
    const index = island.indexAt(x, y);
    towns.push({ name, x, y, biome: pool === cells.lake ? 'lake' : BIOME_KEYS[index] });
  }
  return towns;
}

/** Try a few spots and keep the roomiest, so the towns spread out by themselves. */
function findSpot(pool, towns, random) {
  let best = null;
  let most = -1;
  const twin = random.between(1, 15) === 1; // now and then, twin cities
  for (let attempt = 0; attempt < 40; attempt++) {
    const c = random.sample(pool);
    const x = ((c % GRID) + random.roll()) * CELL;
    const y = (Math.floor(c / GRID) + random.roll()) * CELL;
    let nearest = Infinity;
    for (const town of towns) nearest = Math.min(nearest, Math.hypot(town.x - x, town.y - y));
    if (twin && nearest > 70 && nearest < 150) return [x, y];
    if (nearest < MIN_DISTANCE) continue;
    const room = Math.min(nearest, 400) + random.roll() * 60;
    if (room > most) { most = room; best = [x, y]; }
    if (attempt > 10 && best) break;
  }
  return best;
}

/** Who can be reached from whom in a single journey, for a beginner. */
function neighborsOf(island, towns) {
  const near = new Map();
  for (const town of towns) {
    const reach = new Reach(island, town.x, town.y, { limit: BASE_RANGE - 30 });
    near.set(town, towns.filter(other => other !== town && reach.costTo(other) < Infinity));
  }
  return near;
}

function canReach(home, near) {
  const seen = new Set([home]);
  const queue = [home];
  for (const town of queue) for (const next of near.get(town)) if (!seen.has(next)) { seen.add(next); queue.push(next); }
  return seen.size;
}

const GENTLE = ['river', 'grassland', 'temperate_deciduous_forest', 'shrubland', 'lake', 'coast'];

function chooseHome(towns, near) {
  let home = towns[0];
  let most = -Infinity;
  for (const town of towns) {
    const neighbors = near.get(town);
    const kinds = new Set(neighbors.map(n => n.biome)).size;
    const fit = Math.min(neighbors.length, 7) + kinds * 0.6 + canReach(town, near) / 12 +
      (town.biome === 'river' ? 4 : GENTLE.includes(town.biome) ? 2 : -4);
    if (fit > most) { most = fit; home = town; }
  }
  return home;
}

/** Fill the towns with people, and give each something it's known for. */
function settle(island, random, towns, home, near) {
  const resident = towns.find(town => town.name === 'Flossvale');
  if (resident && resident !== home) [resident.name, home.name] = [home.name, resident.name];
  else if (!resident) home.name = 'Flossvale';

  // Bigger places grow by water and on good land.
  const appeal = town => ({ coast: 1.5, river: 1.6, grassland: 1.2, lake: 1.2, temperate_deciduous_forest: 1.1, mountain: 0.7, snow: 0.35, tundra: 0.4, wasteland: 0.35, marsh: 0.5, glacier: 0.2 }[town.biome] || 0.9);
  const ranked = towns.filter(town => town !== home)
    .map(town => [town, appeal(town) * (0.35 + random.roll())])
    .sort((a, b) => b[1] - a[1]).map(([town]) => town);
  const n = ranked.length;
  ranked.forEach((town, i) => {
    const share = i / n;
    if (i === 0) town.population = random.between(80001, 260000);
    else if (share < 0.09) town.population = random.between(20001, 80000);
    else if (share < 0.2) town.population = random.between(3001, 20000);
    else if (share < 0.56) town.population = random.between(501, 3000);
    else town.population = random.between(24, 500);
  });
  home.population = random.between(640, 1480);

  for (const town of towns) {
    town.harbour = nearestSea(island.grid, town.x, town.y) >= 0;
    town.seed = random.next();
    town.inn = random.between(5, 15);
    const kinds = GOOD_KEYS.filter(good => good !== 'rubies');
    const made = kinds.filter(good => GOODS[good].cheap.includes(town.biome));
    const missed = kinds.filter(good => GOODS[good].dear.includes(town.biome));
    town.known = random.sample(made.length && random.chance(0.8) ? made : kinds);
    town.lacks = random.sample((missed.length && random.chance(0.8) ? missed : kinds).filter(good => good !== town.known));
  }
  // Home should be able to start somebody off in business.
  home.known = random.sample(['wheat', 'food', 'salt'].filter(good => good !== home.lacks));
  home.inn = 5;
}

/** Dungeons lie off the roads, but not too far off them. */
export function placeDungeons(island, towns, random) {
  const list = Object.values(towns);
  const lairs = {
    Desmodus: ['marsh', 'river'],
    Myotis: ['temperate_deciduous_forest', 'temperate_rain_forest', 'taiga'],
    Centurio: ['shrubland', 'grassland', 'temperate_desert'],
    Eidolon: ['taiga', 'temperate_rain_forest', 'wasteland'],
    Furipterus: ['mountain'],
    Ectophylla: ['snow', 'tundra', 'glacier'],
    Macroderma: ['mountain', 'wasteland', 'temperate_desert'],
    Vampyrum: ['tropical_rain_forest', 'tropical_seasonal_forest'],
    Antrozous: ['subtropical_desert', 'temperate_desert']
  };
  const cells = {};
  for (let c = 0; c < island.grid.length; c++) {
    if (island.landSizes[island.land[c]] < 4000) continue;
    (cells[BIOME_KEYS[island.grid[c]]] ||= []).push(c);
  }
  const names = ['Desmodus', ...random.shuffle(Object.keys(lairs).filter(name => name !== 'Desmodus')).slice(0, 6)];
  const dungeons = {};
  for (const name of names) {
    const home = lairs[name].find(biome => (cells[biome] || []).length > 30);
    if (!home) continue;
    for (let attempt = 0; attempt < 300; attempt++) {
      const c = random.sample(cells[home]);
      const x = ((c % GRID) + 0.5) * CELL;
      const y = (Math.floor(c / GRID) + 0.5) * CELL;
      const nearest = Math.min(...list.map(town => Math.hypot(town.x - x, town.y - y)));
      const apart = Math.min(Infinity, ...Object.values(dungeons).map(d => Math.hypot(d.x - x, d.y - y)));
      if (nearest < 95 || nearest > 300 - 0.2 * attempt + 60 || apart < 520 - attempt) continue;
      dungeons[name] = { name, x, y, biome: BIOME_KEYS[island.grid[c]], boss: DUNGEON_NAMES[name].boss };
      break;
    }
  }
  return dungeons;
}
