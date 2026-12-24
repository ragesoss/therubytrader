import { success, failure } from './action.js';
import { journey, luck, tell } from '../state/state.js';
import { GOODS, MONEY, count } from '../concepts/goods.js';
import { gain } from '../concepts/wonders.js';
import { carried } from '../concepts/errands.js';
import { noteMarket } from '../state/ledger.js';
import { number } from '../utilities/words.js';

const HUMBLE = ['food', 'wheat', 'salt', 'wine', 'cloth'];

/** Look over the stalls. They fill up a little every night, and so does your journal. */
export function browse(town) {
  town.market.refresh();
  noteMarket(town);
}

/** The most you could buy, and what's stopping you buying more. */
export function mostBuyable(town, good) {
  const { market } = town;
  const { adventurer } = journey;
  const limits = [
    [market.quantity(good), 'Sorry, there\'s nothing left to buy.'],
    [Math.floor(adventurer.money / market.price(good)), `Sorry, you don't have enough ${MONEY}.`],
    [roomFor(good), 'You\'re carrying too much already!']
  ].sort((a, b) => a[0] - b[0]);
  return { most: Math.max(0, limits[0][0]), reason: limits[0][1] };
}

/** Room in the pack, once the parcels you've promised to deliver are in it. */
export function roomFor(good) {
  const { weight } = GOODS[good];
  if (!weight) return Infinity;
  return Math.max(0, Math.floor((journey.adventurer.spareCapacity - carried()) / weight + 1e-9));
}

export function mostSellable(town, good) {
  const { market } = town;
  const owned = journey.adventurer.goods[good];
  const price = market.sellPrice(good);
  if (!owned) return { most: 0, reason: `You don't have any ${GOODS[good].name} to sell.` };
  if (price < 1) return { most: 0, reason: 'They\'re not worth anything here.' };
  const affordable = Math.floor(market.purse / price);
  if (affordable < 1) return { most: 0, reason: 'The market has run out of money.' };
  return { most: Math.min(owned, affordable), reason: null };
}

export function buy(town, good, wanted = 1) {
  const { adventurer } = journey;
  const { market } = town;
  const { most, reason } = mostBuyable(town, good);
  if (most < 1) return failure(reason);
  const n = Math.min(wanted, most);
  const price = market.price(good);
  adventurer.pay(price * n);
  adventurer.stow(good, n, price);
  town.stock[good] -= n;
  town.purse += price * n;
  market.lean(good, n);
  journey.tally.bought = (journey.tally.bought || 0) + n;
  let extra = '';
  if (adventurer.has('bakers_dozen') && HUMBLE.includes(good)) {
    const card = adventurer.wonders.bakers_dozen; // stamped once for each one you buy
    card[good] = (card[good] || 0) + n;
    const free = Math.min(Math.floor(card[good] / 12), town.stock[good], roomFor(good));
    if (free > 0) {
      card[good] -= free * 12;
      adventurer.stow(good, free, 0);
      town.stock[good] -= free;
      extra = ` A dozen is thirteen: ${count(good, free)} for nothing.`;
    }
  }
  if (good === 'salt' && n >= 10 && !adventurer.has('grain_of_salt') && town.harbour && luck.chance(0.35)) {
    gain('grain_of_salt');
    extra += ' At the bottom of the sack there\'s one grain that isn\'t like the others.';
  }
  return success(`You have ${number(adventurer.money)} ${MONEY} left.${extra}`, { n, total: price * n });
}

export function sell(town, good, wanted = 1) {
  const { adventurer } = journey;
  const { market } = town;
  const { most, reason } = mostSellable(town, good);
  if (most < 1) return failure(reason);
  const n = Math.min(wanted, most);
  const price = market.sellPrice(good);
  const profit = (price - (adventurer.paid[good] || 0)) * n;
  adventurer.unload(good, n);
  adventurer.getPaid(price * n);
  town.stock[good] = (town.stock[good] || 0) + n;
  town.purse -= price * n;
  market.lean(good, -n);
  journey.tally.sold = (journey.tally.sold || 0) + n;
  if (profit > (journey.tally.bestSale?.profit || 0)) journey.tally.bestSale = { profit: Math.round(profit), good, n, town: town.name };
  if (good === 'relics') adventurer.suspicion += 0.5;
  // Turning a profit teaches you something, the first time each day.
  if (town.lessons?.day !== journey.day) town.lessons = { day: journey.day, goods: [] };
  if (profit > 5 && !town.lessons.goods.includes(good)) {
    town.lessons.goods.push(good);
    if (adventurer.practise('streetwise', 2)) tell(`Your streetwise is now ${adventurer.skills.streetwise}.`, 'good');
  }
  const left = adventurer.goods[good] > 0 && wanted > n ? ' That\'s all the money they have.' : '';
  return success(`Sold! You have ${number(adventurer.money)} ${MONEY}.${left}`, { n, total: price * n, profit });
}

export function sellRabbits(town) {
  const { adventurer } = journey;
  const { count: rabbits } = adventurer.wonders.two_rabbits;
  const total = Math.min(rabbits * 2, town.purse);
  adventurer.getPaid(total);
  town.purse -= total;
  delete adventurer.wonders.two_rabbits;
  return success(`You sell ${rabbits} rabbits for ${total} ${MONEY}, and then, as you turn to go, one more.`);
}
