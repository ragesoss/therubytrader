import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './helpers.js';
import { journey, luck } from '../docs/js/state/state.js';
import { save, savedJourneys, graveyard, hall } from '../docs/js/state/saves.js';
import { arrive } from '../docs/js/actions/town_actions.js';
import { passDays } from '../docs/js/state/calendar.js';
import { wakeUp, layToRest, enterTheHall } from '../docs/js/state/endings.js';

test('dying in a normal game puts you back in the last town, with what you had when you left it', () => {
  const now = start({ name: 'Felis', dice: 'nine lives' });
  arrive(now.towns.Flossvale);
  now.adventurer.goods.wheat = 7;
  save();
  const { day } = now;
  const dice = luck.state.slice();
  for (let deaths = 1; deaths <= 3; deaths++) {
    passDays(4);
    journey.adventurer.life = 0;
    journey.adventurer.goods.wheat = 0;
    assert.equal(wakeUp(), true);
    assert.equal(journey.adventurer.life, 20);
    assert.equal(journey.adventurer.goods.wheat, 7);
    assert.equal(journey.day, day);
    assert.equal(journey.tally.deaths, deaths);
    assert.ok(journey.dungeons.Desmodus.description, 'the dungeons wake up as well');
  }
  assert.notDeepEqual(luck.state, dice, 'the same goblin would be waiting');
  assert.ok(!journey.over);
});

test('dying in a hardcore game is dying', () => {
  const now = start({ name: 'Raphus', dice: 'dodo', mode: 'hardcore' });
  arrive(now.towns.Flossvale);
  assert.ok(savedJourneys().some(saved => saved.id === now.id));
  layToRest('Killed by a goblin, 4 leagues from Abies.');
  assert.equal(journey.over, 'dead');
  assert.ok(!savedJourneys().some(saved => saved.id === now.id));
  assert.equal(graveyard()[0].name, 'Raphus');
  assert.match(graveyard()[0].epitaph, /goblin/);
  save();
  assert.ok(!savedJourneys().some(saved => saved.id === now.id), 'and there is no coming back');
});

test('ascending puts your name on the wall, quickest first', () => {
  for (const [name, days] of [['Testudo', 90], ['Lepus', 12], ['Bradypus', 300]]) {
    const now = start({ name, dice: name });
    arrive(now.towns.Flossvale);
    now.day = days;
    enterTheHall();
    assert.equal(journey.over, 'ascended');
    assert.ok(!savedJourneys().some(saved => saved.id === now.id));
  }
  assert.deepEqual(hall().map(entry => entry.name), ['Lepus', 'Testudo', 'Bradypus']);
  assert.equal(hall()[0].isle, 'Rosales');
});
