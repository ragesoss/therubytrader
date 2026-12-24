import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './helpers.js';
import { GOODS, GOOD_KEYS } from '../docs/js/concepts/goods.js';
import { buy, sell, mostBuyable, mostSellable } from '../docs/js/actions/market_actions.js';
import { passDays } from '../docs/js/state/calendar.js';

const open = town => { town.market.refresh(); return town; };

test('prices hold still for the day, whatever you do', () => {
  const journey = start();
  journey.adventurer.money = 5000;
  const town = open(journey.towns.Flossvale);
  const before = town.market.prices();
  buy(town, 'food', 40);
  sell(town, 'food', 40);
  assert.deepEqual(town.market.prices(), before);
});

test('buying a lot pushes tomorrow\'s price up, and it settles down again', () => {
  const journey = start();
  journey.adventurer.money = 50000;
  journey.adventurer.gear.carrier = 'wagon';
  const town = open(journey.towns.Flossvale);
  buy(town, 'wheat', Infinity);
  passDays(1);
  const pushed = town.market.pressure('wheat', journey.day);
  assert.ok(pushed > 0.02);
  passDays(40);
  assert.ok(town.market.pressure('wheat', journey.day) < pushed / 5);
});

test('nobody gets rich by buying and selling in the same market', () => {
  const journey = start({ strongest: 'streetwise' });
  journey.adventurer.skills.streetwise = 12;
  journey.adventurer.wonders.silver_tongue = true;
  for (const town of Object.values(journey.towns)) {
    open(town);
    for (const good of GOOD_KEYS) assert.ok(town.market.sellPrice(good) < town.market.price(good));
  }
});

test('you can\'t buy more than you can carry, afford or find', () => {
  const journey = start();
  const { adventurer } = journey;
  const town = open(journey.towns.Flossvale);
  adventurer.money = 100000;
  for (const good of GOOD_KEYS) buy(town, good, Infinity);
  assert.ok(adventurer.weight <= adventurer.capacity);
  assert.ok(adventurer.money >= 0);
  for (const good of GOOD_KEYS) assert.ok(town.stock[good] >= 0);
  adventurer.money = 1;
  assert.equal(mostBuyable(town, 'silver').most, 0);
  assert.equal(buy(town, 'silver', 1).success, false);
});

test('a town can only buy what it has the money for', () => {
  const journey = start();
  const town = open(journey.towns.Flossvale);
  journey.adventurer.stow('spice', 1000, 0);
  const { most } = mostSellable(town, 'spice');
  const sold = sell(town, 'spice', Infinity);
  assert.equal(sold.n, most);
  assert.ok(town.purse >= 0);
  assert.ok(journey.adventurer.goods.spice > 0);
});

test('it is possible to make a living', () => {
  // Averaged over the isle, goods bought where they're made sell for more elsewhere.
  const journey = start();
  const towns = Object.values(journey.towns);
  for (const good of GOOD_KEYS) {
    const prices = towns.map(town => town.market.price(good)).sort((a, b) => a - b);
    const cheap = prices[Math.floor(prices.length * 0.2)];
    const dear = prices[Math.floor(prices.length * 0.8)];
    assert.ok(dear * 0.91 > cheap, `${good}: ${cheap} to ${dear}`);
    const middle = prices[Math.floor(prices.length / 2)] / GOODS[good].price;
    assert.ok(middle > 0.6 && middle < 1.5, `${good} usually goes for ${middle} of its usual price`);
  }
});
