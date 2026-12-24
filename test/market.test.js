import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './helpers.js';
import { GOODS, GOOD_KEYS } from '../docs/js/concepts/goods.js';
import { browse, buy, sell, mostBuyable, mostSellable } from '../docs/js/actions/market_actions.js';
import { known } from '../docs/js/state/ledger.js';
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

test('the stalls fill up again while you stay in town, and you notice', () => {
  const journey = start();
  journey.adventurer.money = 50000;
  journey.adventurer.gear.carrier = 'wagon';
  const town = journey.towns.Flossvale;
  browse(town);
  buy(town, 'wheat', Infinity);
  town.purse = 0;
  assert.equal(town.stock.wheat, 0);
  browse(town);
  assert.equal(town.stock.wheat, 0, 'not on the same day, though');
  passDays(10);
  browse(town);
  assert.ok(town.stock.wheat > 0);
  assert.ok(town.purse > 0);
  assert.deepEqual(known('Flossvale', 'wheat'), { price: town.market.price('wheat'), day: 11, heard: false, age: 0 });
});

test('a dozen is thirteen, however you get to twelve', () => {
  const journey = start();
  const { adventurer } = journey;
  adventurer.money = 50000;
  adventurer.wonders.bakers_dozen = {};
  const town = open(journey.towns.Flossvale);
  town.stock.wheat = 100;
  for (let i = 0; i < 11; i++) buy(town, 'wheat', 1);
  assert.equal(adventurer.goods.wheat, 11);
  assert.match(buy(town, 'wheat', 1).text, /1 wheat for nothing/);
  assert.equal(adventurer.goods.wheat, 13);
  assert.equal(town.stock.wheat, 87);
  // If they've run out, they owe you.
  buy(town, 'wheat', Infinity);
  assert.equal(adventurer.goods.wheat, 100);
  town.stock.wheat = 50;
  buy(town, 'wheat', 1);
  assert.equal(adventurer.goods.wheat, 101 + Math.floor(88 / 12));
  buy(town, 'silver', 12);
  assert.equal(adventurer.goods.silver % 13 === 0 && adventurer.goods.silver > 0, false, 'silver isn\'t humble');
});

test('however you spend it, the bad penny comes back', () => {
  const { adventurer } = start();
  adventurer.wonders.bad_penny = true;
  adventurer.pay(10);
  assert.equal(adventurer.money, 91);
  adventurer.pay(0);
  assert.equal(adventurer.money, 91);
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
