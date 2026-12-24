import test from 'node:test';
import assert from 'node:assert/strict';
import { start, exists, assertReadable } from './helpers.js';
import { FOES, FOE_KEYS, meet, isBoss } from '../docs/js/concepts/foes.js';
import { BIOMES } from '../docs/js/concepts/biome.js';
import * as encounter from '../docs/js/actions/encounter_actions.js';
import { Dungeon } from '../docs/js/concepts/dungeon.js';
import { Delve } from '../docs/js/actions/dungeon_actions.js';
import { luck } from '../docs/js/state/state.js';

const { Fight } = encounter;

function fightOn(fight, move, limit = 400) {
  const said = [];
  for (let i = 0; i < limit && !fight.over; i++) {
    const result = move(fight);
    said.push(result.text);
    if (result.aftermath) said.push(result.aftermath);
  }
  return said;
}

test('every creature on every road has a face and a voice', () => {
  for (const [biome, { monsters, scene }] of Object.entries(BIOMES)) {
    assert.ok(exists(`media/scenes/${scene}.webp`), scene);
    for (const key of Object.keys(monsters)) assert.ok(FOES[key], `${key} in ${biome}`);
  }
  for (const key of FOE_KEYS) for (const art of FOES[key].art || [key]) assert.ok(exists(`media/portraits/${art}.webp`), art);
});

test('every creature can be fought to the end, by somebody strong and by somebody weak', () => {
  for (const key of FOE_KEYS) {
    for (const strong of [true, false]) {
      const journey = start({ dice: key });
      const { adventurer } = journey;
      if (strong) { adventurer.skills.swordfighting = 12; adventurer.gear.blade = 'stone'; adventurer.life = adventurer.maxLife = 500; }
      const fight = new Fight(meet(key, luck));
      const said = fightOn(fight, f => f.fight());
      for (const text of said) assertReadable(assert, text, key);
      assert.ok(fight.over === 'won' || fight.over === 'dead', `${key} never ended`);
      if (strong) assert.equal(fight.over, 'won');
      if (fight.over === 'won') assert.equal(adventurer.experience[key], 1);
      assert.ok(adventurer.life >= 0);
    }
  }
});

test('odds are always odds', () => {
  const journey = start();
  for (const skill of [1, 4, 8, 12]) {
    for (const name of Object.keys(journey.adventurer.skills)) journey.adventurer.skills[name] = skill;
    for (const key of FOE_KEYS) {
      const foe = meet(key, luck);
      for (const chance of ['chanceToHit', 'chanceToBeHit', 'chanceToRun', 'chanceToParley', 'chanceToFeed']) {
        const p = encounter[chance](foe);
        assert.ok(p > 0 && p < 1, `${chance} of ${key} at ${skill}: ${p}`);
      }
      const [least, most] = encounter.damageFrom(foe);
      assert.ok(least >= 1 && most >= least);
      assert.ok(encounter.prospects(foe)[1]);
    }
  }
});

test('running away, talking, feeding, throwing and drinking all come to something', () => {
  for (const key of FOE_KEYS.filter(k => !isBoss(k))) {
    const journey = start({ dice: `other ${key}` });
    const { adventurer } = journey;
    adventurer.life = adventurer.maxLife = 900;
    adventurer.stow('food', 280);
    adventurer.kit = { draught: 5, herring: 2, snake_oil: 40 };
    const run = new Fight(meet(key, luck));
    for (const text of fightOn(run, f => f.run())) assertReadable(assert, text, key);
    assert.equal(run.over, 'away');
    const drink = new Fight(meet(key, luck));
    for (let i = 0; i < 5; i++) assertReadable(assert, drink.drinkDraught().text, key);
    for (let i = 0; i < 40 && !drink.over; i++) assertReadable(assert, drink.drinkSnakeOil().text, key);
    const herring = new Fight(meet(key, luck));
    assertReadable(assert, herring.throwHerring().text, key);
    assert.equal(herring.over, 'away');
    const foe = meet(key, luck);
    if (encounter.canParley(foe)) {
      const talk = new Fight(foe);
      for (const text of fightOn(talk, f => (f.toll ? f.payToll() : f.parley()))) assertReadable(assert, text, key);
      assert.equal(talk.over, 'peace');
    }
    if (encounter.canFeed(foe)) {
      const feed = new Fight(meet(key, luck));
      for (const text of fightOn(feed, f => f.feed(), 30)) assertReadable(assert, text, key);
      assert.equal(feed.over, 'peace');
    }
  }
});

test('the cat gives you two of its lives', () => {
  const { adventurer } = start();
  adventurer.wonders.cat = { lives: 2 };
  let rescues = 0;
  for (let i = 0; i < 200; i++) {
    const fight = new Fight(meet('troll', luck));
    adventurer.life = 1;
    while (!fight.over && adventurer.wonders.cat.lives + rescues === 2) { if (fight.fight().rescue) rescues += 1; if (rescues === 2) break; }
    if (fight.over === 'dead' || rescues === 2) break;
  }
  assert.equal(rescues, 2);
  assert.equal(adventurer.wonders.cat.lives, 0);
});

test('every dungeon can be cleared from the top to the bottom', () => {
  for (const name of ['Desmodus', 'Myotis', 'Centurio', 'Eidolon', 'Furipterus', 'Ectophylla', 'Macroderma', 'Vampyrum', 'Antrozous']) {
    const journey = start({ dice: name });
    const { adventurer } = journey;
    adventurer.life = adventurer.maxLife = 5000;
    adventurer.skills.swordfighting = 12;
    adventurer.wonders.skeleton_key = true;
    const boss = FOE_KEYS.find(key => FOES[key].boss === name);
    assert.ok(boss, `nobody lives at the bottom of ${name}`);
    const dungeon = new Dungeon({ name, x: 10, y: 10, biome: 'marsh', boss });
    const delve = new Delve(dungeon);
    assertReadable(assert, delve.monstersList, name);
    let levels = 0;
    while (!delve.cleared) {
      const { fight, said } = delve.descend();
      fightOn(fight, f => f.fight());
      assert.equal(fight.over, 'won');
      for (const text of [...said, ...delve.plunder()]) assertReadable(assert, text, name);
      levels += 1;
    }
    assert.ok(levels >= 4 && levels <= 6);
    assert.ok(adventurer.goods.rubies >= 6, 'no rubies at the bottom');
    assert.equal(dungeon.cleared, journey.day);
  }
});
