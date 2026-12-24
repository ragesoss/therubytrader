import { journey, luck, tell } from './state.js';
import { Market } from '../concepts/market.js';
import { begin } from '../concepts/events.js';
import { COMPANIONS } from '../concepts/companions.js';
import { MONEY, count } from '../concepts/goods.js';

const EVENT_CHANCE = 1 / 62; // for each quiet town, each day

/** Let time go by. Anything you'd want to know about ends up in the news. */
export function passDays(n) {
  for (let i = 0; i < n; i++) passDay();
}

function passDay() {
  journey.day += 1;
  const { day, adventurer } = journey;
  for (const town of Object.values(journey.towns)) {
    Market.settleTrades(town);
    if (town.event && day > town.event.until) town.event = null;
    else if (!town.event && luck.chance(EVENT_CHANCE)) town.event = begin(town, day, luck);
  }
  adventurer.suspicion = Math.max(0, adventurer.suspicion - 0.1);
  payWages(adventurer);
  feedWonders(adventurer);
  for (const errand of journey.errands) {
    if (errand.due < day && !errand.late) {
      errand.late = true;
      tell(`You've run out of time to ${errand.task}.`, 'bad');
    }
  }
  journey.errands = journey.errands.filter(errand => !errand.late);
}

function payWages(adventurer) {
  for (const key of adventurer.companions.slice()) {
    const { name, wage } = COMPANIONS[key];
    if (adventurer.canAfford(wage)) {
      adventurer.pay(wage);
      journey.tally.wages = (journey.tally.wages || 0) + wage;
    } else {
      adventurer.companions = adventurer.companions.filter(other => other !== key);
      tell(`You can't pay ${name}, who shakes your hand, checks your purse to be sure, and goes.`, 'bad');
    }
    if (key === 'bufo') adventurer.heal(2);
    if (key === 'gulo') {
      if (!adventurer.unload('food', 1)) adventurer.unload('wheat', 2);
    }
  }
}

const FIBONACCI = [2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233];

function feedWonders(adventurer) {
  const { white_elephant: elephant, golden_goose: goose, two_rabbits: rabbits } = adventurer.wonders;
  const { day } = journey;
  if (elephant) {
    if (adventurer.goods.wheat >= 3) adventurer.unload('wheat', 3);
    else if (adventurer.money >= 6) adventurer.pay(6);
    else adventurer.unload('food', 2);
  }
  if (goose && day >= goose.next) {
    goose.next = day + luck.between(6, 9);
    const price = luck.between(55, 95);
    adventurer.getPaid(price);
    tell(`The goose has laid. You sell the egg for ${price} ${MONEY}.`, 'good');
  }
  if (rabbits && day >= rabbits.next) {
    rabbits.next = day + 7;
    const generation = FIBONACCI.indexOf(rabbits.count);
    const more = FIBONACCI[generation + 1];
    if (more) {
      tell(`You had ${rabbits.count} rabbits. You have ${more} rabbits.`);
      rabbits.count = more;
    }
    const eaten = adventurer.unload('wheat', Math.ceil(rabbits.count / 4)) || adventurer.unload('food', Math.ceil(rabbits.count / 6));
    if (eaten && rabbits.count >= 21) tell('The rabbits have been at your stores.', 'bad');
  }
}

export const lootList = loot => Object.entries(loot).filter(([, n]) => n > 0).map(([good, n]) => count(good, n));
