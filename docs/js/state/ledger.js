import { journey } from './state.js';
import { GOODS, GOOD_KEYS } from '../concepts/goods.js';

// What you've seen, and what you've been told: { town: { good: [price, day, heard] } }

export function noteMarket(town) {
  const prices = town.market.prices();
  const page = journey.ledger[town.name] ||= {};
  for (const good of GOOD_KEYS) page[good] = [prices[good], journey.day, 0];
}

export function noteHearsay(town, good, price, day = journey.day) {
  const page = journey.ledger[town.name] ||= {};
  if (page[good] && !page[good][2] && page[good][1] >= day) return; // you saw it yourself
  page[good] = [price, day, 1];
}

/** @returns {{price: number, day: number, heard: boolean, age: number} | null} */
export function known(townName, good) {
  const entry = journey.ledger[townName]?.[good];
  if (!entry) return null;
  return { price: entry[0], day: entry[1], heard: Boolean(entry[2]), age: journey.day - entry[1] };
}

/** Every town with a known price for a good, dearest first. */
export function pricesFor(good) {
  return Object.keys(journey.ledger)
    .map(name => ({ town: name, ...known(name, good) }))
    .filter(entry => entry.price)
    .sort((a, b) => b.price - a.price);
}

/** -0.3 means thirty per cent under the usual price. */
export const versusUsual = (good, price) => price / GOODS[good].price - 1;
