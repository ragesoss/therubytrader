import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './helpers.js';
import { tallied, commaList, plural, inWords } from '../docs/js/utilities/words.js';
import { FOES, FOE_KEYS, isBoss } from '../docs/js/concepts/foes.js';
import { Delve } from '../docs/js/actions/dungeon_actions.js';

test('counting what\'s in a dungeon', () => {
  assert.deepEqual(tallied(['an ogre', 'a wolf', 'an ogre', 'a wolf', 'an ogre', 'Horrens the dragon']), ['three ogres', 'two wolves', 'Horrens the dragon']);
  assert.equal(commaList(tallied(['a giant spider', 'a giant spider', 'a yeti', 'a yeti'])), 'two giant spiders and two yeti');
  assert.equal(commaList(tallied(['a lizardman', 'a lizardman'])), 'two lizardmen');
  assert.deepEqual(tallied(['a sergeant of the watch', 'a sergeant of the watch']), ['two sergeants of the watch']);
  assert.equal(commaList(tallied([])), '');
});

test('every foe can come in twos without embarrassment', () => {
  for (const key of FOE_KEYS.filter(foe => !isBoss(foe))) {
    const [pair] = tallied([FOES[key].name, FOES[key].name]);
    assert.match(pair, /^two [a-z' -]+$/, pair);
    assert.doesNotMatch(pair, /(sss|mans|wolfs|sheeps|xs|chs|shs|[^aeiou]ys)$/, pair);
  }
});

test('dungeons say what they still have in them', () => {
  const now = start();
  for (const dungeon of Object.values(now.dungeons)) {
    const said = new Delve(dungeon).monstersList;
    assert.ok(said.length > 0);
    const words = said.split(/, | and /);
    assert.equal(new Set(words).size, words.length, `the same thing twice: ${said}`);
  }
});

test('numbers and plurals', () => {
  assert.equal(plural(1, 'league'), '1 league');
  assert.equal(plural(3, 'ruby', 'rubies'), '3 rubies');
  assert.equal(inWords(2), 'two');
});
