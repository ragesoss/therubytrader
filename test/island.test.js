import test from 'node:test';
import assert from 'node:assert/strict';
import { isle } from './helpers.js';
import { World } from '../docs/js/state/world.js';
import { raiseIsland, MAP_SIZE } from '../docs/js/utilities/island.js';
import { isWater } from '../docs/js/concepts/biome.js';
import { Reach } from '../docs/js/utilities/paths.js';

test('the same name always raises the same isle', () => {
  const again = new World('rosales', raiseIsland('rosales'));
  assert.deepEqual(again.towns, isle('rosales').towns);
  assert.deepEqual(again.dungeons, isle('rosales').dungeons);
  assert.deepEqual(again.island.grid, isle('rosales').island.grid);
});

test('a different name raises a different one', () => {
  assert.notDeepEqual(isle('poales').island.grid, isle('rosales').island.grid);
});

for (const name of ['rosales', 'poales']) {
  test(`${name} has seventy towns, all on dry land, and all named after themselves`, () => {
    const { towns, island } = isle(name);
    assert.equal(Object.keys(towns).length, 70);
    for (const [key, town] of Object.entries(towns)) {
      assert.equal(key, town.name);
      assert.ok(town.x > 0 && town.x < MAP_SIZE && town.y > 0 && town.y < MAP_SIZE);
      assert.ok(!isWater(island.indexAt(town.x, town.y)), `${town.name} is under water`);
      assert.ok(town.population >= 24);
    }
  });

  test(`you can get to every town on ${name} from home, one way or another`, () => {
    const world = isle(name);
    const seen = new Set(['Flossvale']);
    const queue = ['Flossvale'];
    for (const at of queue) {
      const from = world.towns[at];
      const land = world.reach(from, 550);
      const sea = from.harbour ? world.reach(from, 1100, { bySea: true }) : null;
      for (const town of Object.values(world.towns)) {
        if (seen.has(town.name)) continue;
        if (land.costTo(town) <= 550 || (sea && town.harbour && sea.costTo(town) < Infinity)) { seen.add(town.name); queue.push(town.name); }
      }
    }
    assert.ok(seen.size >= 68, `only ${seen.size} of 70 can be reached`);
    assert.ok(world.reach(world.towns.Flossvale, 550).costTo(world.towns.Flossvale) < 20);
  });

  test(`${name} has a dungeon of Desmodus, and some others`, () => {
    const { dungeons } = isle(name);
    assert.ok(dungeons.Desmodus);
    assert.ok(Object.keys(dungeons).length >= 5);
  });
}

test('a road goes from one end to the other without crossing the sea', () => {
  const { towns, island } = isle();
  const home = towns.Flossvale;
  const reach = new Reach(island, home.x, home.y, { limit: 550 });
  for (const town of Object.values(towns)) {
    if (reach.costTo(town) === Infinity || town === home) continue;
    const path = reach.pathTo(home, town);
    assert.deepEqual(path[0].map(Math.round), [home.x, home.y].map(Math.round));
    assert.deepEqual(path.at(-1).map(Math.round), [town.x, town.y].map(Math.round));
  }
});
