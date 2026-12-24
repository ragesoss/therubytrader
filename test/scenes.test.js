import test from 'node:test';
import assert from 'node:assert/strict';
import { start, exists, assertReadable } from './helpers.js';
import { QUESTS, WONDERS, WONDER_KEYS, FOUND_ON_THE_ROAD, gain, leads, leaveQuest, questsShowing, wakeQuests } from '../docs/js/concepts/wonders.js';
import { ROAD_EVENTS } from '../docs/js/concepts/road_events.js';
import { EVENTS, begin, describeHere, describeFrom } from '../docs/js/concepts/events.js';
import { COMPANIONS } from '../docs/js/concepts/companions.js';
import { MASTERS } from '../docs/js/concepts/masters.js';
import { FOES } from '../docs/js/concepts/foes.js';
import { GOOD_KEYS } from '../docs/js/concepts/goods.js';
import { journey, luck } from '../docs/js/state/state.js';
import { gossip, talkative } from '../docs/js/concepts/rumours.js';

// Play every scene in the game, and try everything that can be done in it.

function checkPictures(scene, where) {
  if (scene.portrait) assert.ok(exists(`media/portraits/${scene.portrait}.webp`), `${where}: no portrait ${scene.portrait}`);
  if (scene.scene) assert.ok(exists(`media/scenes/${scene.scene}.webp`), `${where}: no scene ${scene.scene}`);
  if (scene.sound) assert.ok(exists(`audio/sfx/${scene.sound}.mp3`), `${where}: no sound ${scene.sound}`);
}

function checkOutcome(outcome, where) {
  assertReadable(assert, outcome.text, where);
  checkPictures(outcome, where);
  if (outcome.fight) assert.ok(FOES[outcome.fight], `${where}: no such foe as ${outcome.fight}`);
  if (outcome.days) assert.ok(outcome.days > 0 && outcome.days < 10);
  assert.ok(journey.adventurer.alive, `${where} killed the player outright`);
  for (const good of GOOD_KEYS) assert.ok(journey.adventurer.goods[good] >= 0, `${where}: owes ${good}`);
  assert.ok(journey.adventurer.money >= 0, `${where}: in debt`);
}

/** Run each choice of a scene many times over, as somebody rich and as somebody poor. */
function playOut(where, makeScene) {
  const tried = new Set();
  let offered = 0;
  for (let i = 0; i < 14; i++) {
    for (const rich of [true, false]) {
      let index = 0;
      let choices = 1;
      while (index < choices) {
        start({ dice: `${where} ${i} ${index}` });
        const { adventurer } = journey;
        if (rich) {
          adventurer.money = 20000;
          adventurer.gear.carrier = 'wagon';
          adventurer.kit = { draught: 3, herring: 3, snake_oil: 3 };
          for (const good of GOOD_KEYS) adventurer.stow(good, good === 'rubies' ? 5 : 40, 1);
        }
        const scene = makeScene();
        if (!scene) break;
        offered += 1;
        assertReadable(assert, scene.text, where);
        checkPictures(scene, where);
        choices = scene.choices?.length || 0;
        const choice = scene.choices?.[index];
        if (!choice) break;
        assertReadable(assert, choice.label, where);
        if (choice.odds) assert.ok(choice.odds() > 0 && choice.odds() < 1);
        const reason = choice.needs?.();
        if (reason) assertReadable(assert, reason, where);
        else { checkOutcome(choice.run(), `${where} / ${choice.label}`); tried.add(index); }
        index += 1;
      }
    }
  }
  assert.ok(offered > 0, `${where} never came up`);
  return tried;
}

for (const [key, event] of Object.entries(ROAD_EVENTS)) {
  test(`on the road: ${key.replaceAll('_', ' ')}`, () => {
    for (const biome of event.biomes || (event.sea ? ['ocean'] : ['grassland', 'marsh'])) {
      const scene = event.sea ? 'ocean' : 'grassland';
      const tried = playOut(key, () => event.begin({ biome, scene, bySea: Boolean(event.sea), skip: () => luck.between(0, 2) }));
      assert.ok(tried.size > 0);
      break;
    }
  });
}

for (const [key, quest] of Object.entries(QUESTS)) {
  test(`in town: ${key.replaceAll('_', ' ')}`, () => {
    assertReadable(assert, quest.open, key);
    assertReadable(assert, quest.rumour('Olea'), key);
    const tried = playOut(key, () => quest.begin());
    assert.ok(tried.size > 0);
    // Somewhere on every isle there's a town it suits.
    const journeyNow = start({ dice: key });
    assert.ok(quest.suits(journeyNow.towns[journeyNow.quests[key].place]), `${key} was put somewhere odd`);
  });
}

test('somebody you have met will still be there when you come back', () => {
  for (const [key, quest] of Object.entries(QUESTS)) {
    for (let i = 0; i < 6; i++) {
      const now = start({ dice: `again ${key} ${i}` });
      now.adventurer.money = 5000;
      const town = now.towns[now.quests[key].place];
      const showing = () => questsShowing(quest.where, town).some(entry => entry.key === key);
      while (!showing()) wakeQuests(town);
      assert.deepEqual(leads(), []);
      const { choices = [] } = quest.begin();
      if (i < choices.length && !choices[i].needs?.()) choices[i].run();
      leaveQuest(key, town);
      const state = now.quests[key];
      if (!state) { assert.ok(now.adventurer.has(key)); assert.deepEqual(leads(), []); continue; }
      if (state.place !== town.name) { assert.deepEqual(leads(), [], `${key} left a note after moving on`); continue; }
      assert.equal(showing(), key === 'stone_sword', 'once a visit');
      wakeQuests(town);
      assert.ok(showing(), `${key} had gone`);
      assert.equal(leads().length, 1);
      assertReadable(assert, leads()[0], key);
      if (quest.note) assert.equal(leads()[0], quest.note(town.name));
    }
  }
});

test('a curse is not a wonder', () => {
  const now = start();
  gain('albatross_cursed');
  assert.equal(now.tally.wonders || 0, 0);
  gain('albatross');
  assert.equal(now.tally.wonders, 1);
});

test('every wonder can be come by', () => {
  assert.deepEqual([...Object.keys(QUESTS), ...FOUND_ON_THE_ROAD].sort(), WONDER_KEYS.slice().sort());
  for (const { name, about } of Object.values(WONDERS)) { assertReadable(assert, name, 'wonder'); assertReadable(assert, about, name); }
});

test('news of every sort of event reads properly', () => {
  const { towns } = start();
  for (const kind of Object.keys(EVENTS)) {
    let happened = 0;
    for (const town of Object.values(towns)) {
      const event = begin(town, 3, luck, [kind]);
      if (!event) continue;
      happened += 1;
      assertReadable(assert, describeHere(event), kind);
      assertReadable(assert, describeFrom(event, town.name), kind);
      for (const good of Object.keys(event.goods)) assert.ok(GOOD_KEYS.includes(good));
    }
    assert.ok(happened > 0, `${kind} can't happen anywhere`);
  }
});

test('everybody for hire has a face and something to say', () => {
  for (const [key, companion] of Object.entries(COMPANIONS)) {
    assert.ok(exists(`media/portraits/c_${key}.webp`), key);
    for (const field of ['name', 'trade', 'quirk', 'pitch']) assertReadable(assert, companion[field], key);
  }
  for (const [skill, master] of Object.entries(MASTERS)) {
    assert.ok(exists(`media/portraits/${master.portrait}.webp`), skill);
    for (const field of ['name', 'trade', 'pitch', 'lesson']) assertReadable(assert, master[field], skill);
  }
});

test('people talk, and then they run out of things to say', () => {
  const heard = {};
  for (let i = 0; i < 25; i++) {
    const now = start({ dice: `talk ${i}` });
    now.day = 40;
    now.adventurer.wonders.grain_of_salt = true;
    for (const town of Object.values(now.towns)) {
      town.talks = 0;
      const most = talkative(town);
      for (let n = 0; n < most; n++) {
        const news = gossip(town);
        assert.ok(news, 'nothing to say');
        assertReadable(assert, news.text, news.kind);
        heard[news.kind] = (heard[news.kind] || 0) + 1;
      }
      assert.equal(gossip(town), null);
    }
  }
  for (const kind of ['event', 'price', 'clue', 'secret', 'dungeon', 'lore']) assert.ok(heard[kind] > 5, `${kind}: ${heard[kind]}`);
});
