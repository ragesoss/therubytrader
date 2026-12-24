// The two things everybody needs to get at, the way $state and $adventurer
// once were. `journey` is everything that's saved. `world` is the isle itself,
// which is always raised again from its name.

import { Random } from '../utilities/random.js';

export let journey = null;
export let world = null;
export let luck = new Random('luck');

export function setWorld(next) { world = next; }

export function setJourney(next) {
  journey = next;
  luck = next ? new Random(next.rng) : luck;
}

/** Things to tell the player as soon as there's a chance to. */
export function tell(text, kind = 'news') { journey.news.push({ text, kind }); }

export function takeNews() { return journey.news.splice(0); }

export const here = () => journey.towns[journey.at];
