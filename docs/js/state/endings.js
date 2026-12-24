import { journey, luck } from './state.js';
import { bury, enterHall, forget, load, save } from './saves.js';
import { reviveDungeons } from './journey.js';

/**
 * Back to the last town with whatever you had when you left it. The dice have
 * moved on, though, so the same road won't have the same goblin on it.
 * @returns {boolean} false if there's nowhere to wake up
 */
export function wakeUp() {
  const { id, tally: { deaths = 0 } } = journey;
  const turns = luck.between(1, 40);
  if (!load(id)) return false;
  reviveDungeons();
  journey.tally.deaths = Math.max(journey.tally.deaths || 0, deaths) + 1;
  for (let i = 0; i < turns; i++) luck.next();
  save();
  return true;
}

/** For those who only get one. */
export function layToRest(epitaph) {
  const { adventurer, day, isle, id } = journey;
  journey.over = 'dead';
  bury({ name: adventurer.name, look: adventurer.look, day, isle, epitaph, rubies: adventurer.goods.rubies, when: Date.now() });
  forget(id);
}

/** For those who only need one. */
export function enterTheHall() {
  const { adventurer, day, gate, mode, isle, id } = journey;
  journey.over = 'ascended';
  enterHall({ name: adventurer.name, look: adventurer.look, day, gate, mode, isle: isle.replace(/(^|\s)[a-z]/g, letter => letter.toUpperCase()), when: Date.now() });
  forget(id);
}
