import test from 'node:test';
import assert from 'node:assert/strict';
import { start, exists, isle, assertReadable } from './helpers.js';
import { Bot } from './bot.js';
import { journey, luck, setJourney } from '../docs/js/state/state.js';
import { save, load, savedJourneys, forget } from '../docs/js/state/saves.js';
import { reviveDungeons } from '../docs/js/state/journey.js';
import { suspects, nextClue, describeClue, lookAround } from '../docs/js/concepts/quests/ascend.js';
import { arrive, talk, wares, buyGear, buyKit, lessonOffer, takeLesson, hire, partWith, searchChance, beSearched, slipBy, payBribe } from '../docs/js/actions/town_actions.js';
import { waysTo, townsInReach, describeWay, Leg } from '../docs/js/actions/travel_actions.js';
import { postErrands, describe, takeOn, payFor } from '../docs/js/concepts/errands.js';
import { COMPANIONS } from '../docs/js/concepts/companions.js';
import { passDays } from '../docs/js/state/calendar.js';
import { rest } from '../docs/js/actions/inn_actions.js';

test('you start in Flossvale with a hundred copper, a kitchen knife and twenty life', () => {
  const { adventurer, at, day } = start({ strongest: 'stealth' });
  assert.equal(at, 'Flossvale');
  assert.equal(day, 1);
  assert.equal(adventurer.money, 100);
  assert.equal(adventurer.life, 20);
  assert.equal(adventurer.skills.stealth, 3);
  assert.equal(adventurer.skills.survival, 1);
  assert.equal(adventurer.gear.blade, 'knife');
});

test('a journey can be put down and picked up exactly where it was', () => {
  const now = start({ name: 'Rana', dice: 'save' });
  arrive(now.towns.Flossvale);
  talk(now.towns.Flossvale);
  passDays(3);
  save();
  const { id } = now;
  const before = JSON.stringify(journey);
  const next = [luck.next(), luck.next(), luck.next()];
  setJourney(null);
  assert.ok(savedJourneys().some(entry => entry.id === id && entry.name === 'Rana'));
  load(id);
  reviveDungeons();
  assert.equal(JSON.stringify(journey), before);
  assert.deepEqual([luck.next(), luck.next(), luck.next()], next);
  assert.ok(journey.adventurer.status);
  assert.ok(journey.towns.Flossvale.market.price('food') > 0);
  assert.ok(journey.dungeons.Desmodus.description);
  forget(id);
  assert.ok(!savedJourneys().some(entry => entry.id === id));
});

test('clues lead to the gate, and nowhere else', () => {
  for (let i = 0; i < 30; i++) {
    const now = start({ dice: `gate ${i}`, world: isle(i % 2 ? 'rosales' : 'poales') });
    let clues = 0;
    let before = suspects().length;
    for (let clue = nextClue(); clue; clue = nextClue()) {
      clues += 1;
      assertReadable(assert, clue.text, 'clue');
      assertReadable(assert, describeClue(now.clues.at(-1)), 'clue');
      assert.ok(suspects().some(town => town.name === now.gate), 'the clues rule out the gate itself');
      assert.ok(suspects().length < before);
      before = suspects().length;
    }
    assert.ok(clues >= 2 && clues <= 7);
    assert.ok(before <= 12, `${before} towns left after every clue`);
    assert.notEqual(now.gate, 'Flossvale');
    for (const town of Object.values(now.towns)) lookAround(town);
    assert.deepEqual(suspects().map(town => town.name), [now.gate]);
  }
});

test('there is always somewhere to go, even without a copper to your name', () => {
  const now = start();
  now.adventurer.money = 0;
  for (const town of Object.values(now.towns)) {
    now.at = town.name;
    const near = townsInReach();
    assert.ok(near.length > 0, `stuck in ${town.name}`);
    const ways = waysTo(near[0].town);
    const way = ways.land || ways.sea;
    assert.equal(way.fare, 0);
    assert.ok(way.days >= 1);
    assertReadable(assert, describeWay(way), town.name);
  }
});

test('every road ends where it says it does', () => {
  const now = start({ dice: 'roads' });
  now.adventurer.life = now.adventurer.maxLife = 1e6;
  const [{ town }] = townsInReach();
  const way = waysTo(town).land || waysTo(town).sea;
  const leg = new Leg(way);
  const day = now.day;
  let stop;
  do {
    stop = leg.goOn();
    assert.ok(leg.left >= 1);
    assert.ok(exists(`media/scenes/${leg.scene}.webp`));
  } while (stop.kind !== 'arrived');
  assert.ok(now.day >= day + way.days);
});

test('a short cut gets you there sooner', () => {
  const longest = () => {
    const now = start({ dice: 'short cut' });
    now.adventurer.life = now.adventurer.maxLife = 1e6;
    const ways = townsInReach().map(({ town }) => waysTo(town)).map(({ land, sea }) => land || sea);
    return [now, ways.sort((a, b) => b.days - a.days)[0]];
  };
  const [, { days }] = longest();
  assert.ok(days >= 3);
  for (const share of [0, 0.3]) {
    const [now, way] = longest();
    const leg = new Leg(way);
    const saved = leg.skip(share);
    assert.equal(saved, Math.round(days * share));
    while (leg.goOn().kind !== 'arrived');
    assert.equal(now.day, 1 + days - saved);
    assert.equal(way.from.visited, 1);
  }
});

test('to a wayfinder, marsh and jungle and desert are nothing much', () => {
  const now = start({ dice: 'wayfinder' });
  now.adventurer.skills.survival = COMPANIONS.varanus.skills.survival;
  let easier = 0;
  for (const town of Object.values(now.towns)) {
    now.at = town.name;
    now.adventurer.companions = [];
    const alone = new Map(townsInReach().map(entry => [entry.town, entry.land]));
    now.adventurer.companions = ['varanus'];
    for (const { town: other, land } of townsInReach()) {
      const before = alone.get(other) ?? Infinity;
      if (land === before) continue;
      assert.ok(land < before, `${town.name} to ${other.name} got harder`);
      easier += 1;
    }
  }
  assert.ok(easier > 20, `only ${easier} ways got easier`);
});

test('notices come down once it\'s too late', () => {
  const now = start({ dice: 'notices' });
  const { Flossvale: town } = now.towns;
  while (!town.board?.errands.length) { town.board = null; postErrands(town, townsInReach()); }
  const last = Math.max(...town.board.errands.map(errand => errand.due));
  while (now.day < last - 1) {
    passDays(1);
    assert.ok(town.board.errands.length > 0);
    assert.ok(town.board.errands.every(errand => errand.due > now.day));
  }
  passDays(1);
  assert.equal(town.board.errands.length, 0);
});

test('if nothing can be saved, you hear about it once', () => {
  const now = start({ dice: 'no room' });
  now.news.length = 0;
  const told = [];
  for (let i = 0; i < 3; i++) { assert.equal(save(), false); told.push(...now.news.splice(0)); }
  assert.ok(told.length <= 1);
  globalThis.localStorage = { setItem() {}, getItem: () => null, removeItem() {}, key: () => null, length: 0 };
  assert.equal(save(), true);
  globalThis.localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
  for (let i = 0; i < 3; i++) assert.equal(save(), false);
  assert.equal(now.news.length, 1);
  assertReadable(assert, now.news[0].text, 'warning');
  delete globalThis.localStorage;
  assert.ok(savedJourneys().some(saved => saved.id === now.id), 'but it is remembered until the page closes');
});

test('there is honest work, and it pays', () => {
  const kinds = new Set();
  for (const name of Object.keys(isle().towns).slice(0, 14)) {
    for (let i = 0; i < 24; i++) {
      const now = start({ dice: `work ${name} ${i}` });
      if (i % 2) now.adventurer.money = 9000;
      const town = now.towns[name];
      now.at = name;
      postErrands(town, townsInReach());
      for (const errand of town.board.errands) {
        kinds.add(errand.type);
        assertReadable(assert, describe(errand), errand.type);
        assertReadable(assert, errand.task, errand.type);
        if (errand.type === 'procure') now.adventurer.stow(errand.good, errand.n);
        takeOn(town, errand);
        const { worth } = now.adventurer;
        assertReadable(assert, payFor(errand), errand.type);
        assert.ok(now.adventurer.worth > worth - 1, errand.type);
      }
    }
  }
  assert.deepEqual([...kinds].sort(), ['bounty', 'parcel', 'passenger', 'procure', 'strongbox']);
});

test('towns have things to sell, lessons to give, and people to hire', () => {
  const now = start({ dice: 'town' });
  const { adventurer } = now;
  adventurer.money = 200000;
  let bought = 0;
  let taught = 0;
  let hired = 0;
  for (const town of Object.values(now.towns)) {
    now.day += 7;
    now.at = town.name;
    arrive(town);
    if (town.population > 500) for (const item of wares(town).slice(0, 1)) { const result = buyGear(item); assertReadable(assert, result.text, item.key); bought += 1; }
    assertReadable(assert, buyKit('draught', 2).text, 'kit');
    if (lessonOffer(town)) { const result = takeLesson(town); assertReadable(assert, result.text, 'lesson'); taught += result.success; }
    if (town.guest) {
      const { key } = town.guest;
      assertReadable(assert, hire(town).text, key);
      assert.ok(adventurer.travelsWith(key));
      assertReadable(assert, partWith(key).text, key);
      hired += 1;
    }
    assertReadable(assert, rest(town).text, 'inn');
    assert.ok(exists(`media/towns/${town.picture.image}.webp`), town.picture.image);
    assertReadable(assert, town.description, town.name);
    now.news.splice(0).forEach(({ text }) => assertReadable(assert, text, 'news'));
  }
  assert.ok(bought >= 8 && taught >= 8 && hired >= 3, `${bought} bought, ${taught} taught, ${hired} hired`);
  assert.equal(adventurer.gear.armour, 'plate');
  assert.equal(adventurer.gear.carrier, 'wagon');
});

test('the watch only cares about relics', () => {
  const now = start({ dice: 'watch' });
  const city = Object.values(now.towns).find(town => town.population > 20000);
  assert.equal(searchChance(city), 0);
  now.adventurer.stow('relics', 5);
  assert.ok(searchChance(city) > 0.05);
  now.adventurer.money = 5000;
  for (let i = 0; i < 40; i++) { assertReadable(assert, slipBy().text, 'watch'); assertReadable(assert, payBribe().text, 'watch'); now.adventurer.money = 5000; }
  assertReadable(assert, beSearched().text, 'watch');
  assert.equal(now.adventurer.goods.relics, 0);
});

test('companions cost money, and leave when it runs out', () => {
  const now = start();
  now.adventurer.companions = ['panthera', 'bufo'];
  now.adventurer.money = COMPANIONS.panthera.wage + COMPANIONS.bufo.wage;
  assert.equal(now.adventurer.skill('swordfighting'), COMPANIONS.panthera.skills.swordfighting);
  passDays(1);
  assert.equal(now.adventurer.companions.length, 2);
  passDays(1);
  assert.equal(now.adventurer.companions.length, 0);
});

test('a trader with no imagination can play for a hundred days without anything going wrong', () => {
  for (const [name, strongest] of [['rosales', 'swordfighting'], ['poales', 'streetwise']]) {
    const now = start({ dice: `bot ${name}`, strongest, world: isle(name) });
    const bot = new Bot();
    while (now.day < 100) {
      const town = now.towns[now.at];
      const goal = bot.visit(town);
      now.news.splice(0).forEach(({ text }) => assertReadable(assert, text, 'news'));
      assert.ok(goal, `nowhere to go from ${town.name}`);
      if (bot.travel(goal.way)) now.at = goal.town.name;
      else now.adventurer.life = now.adventurer.maxLife;
      assert.ok(Number.isInteger(now.adventurer.money) && now.adventurer.money >= 0, `money: ${now.adventurer.money}`);
    }
    assert.ok(now.adventurer.worth > 1000, `only worth ${now.adventurer.worth}`);
  }
});
