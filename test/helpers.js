import { World } from '../docs/js/state/world.js';
import { raiseIsland } from '../docs/js/utilities/island.js';
import { beginJourney } from '../docs/js/state/journey.js';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const raised = new Map();

/** Isles take a moment to raise, so keep each one around. */
export function isle(name = 'rosales') {
  if (!raised.has(name)) raised.set(name, new World(name, raiseIsland(name)));
  return raised.get(name);
}

export function start({ strongest = 'survival', dice = 'test', name = 'Tester', mode = 'normal', world = isle() } = {}) {
  return beginJourney({ name, look: 'you_kaleh', strongest, mode, world, dice });
}

export const docs = path => fileURLToPath(new URL(`../docs/${path}`, import.meta.url));
export const exists = path => existsSync(docs(path));

/** Something fit to put in front of a player. */
export function assertReadable(assert, text, where) {
  assert.equal(typeof text, 'string', `${where}: no text`);
  assert.ok(text.trim().length > 0, `${where}: empty text`);
  assert.doesNotMatch(text, /undefined|NaN|\[object|null|%[a-z]|Infinity/, `${where}: "${text}"`);
  assert.doesNotMatch(text, /\b(tools|furs|relics|rubies) (is|was|weighs)\b/, `${where}: "${text}"`);
  assert.doesNotMatch(text, / {2}/, `${where}: double space in "${text}"`);
}
