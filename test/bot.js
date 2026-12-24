// A trader with no imagination. It only uses what a player could know, and it
// is how the prices, the monsters and the length of the game were tuned.

import { GOODS, GOOD_KEYS, BIOME_PRICE } from '../docs/js/concepts/goods.js';
import { journey, luck } from '../docs/js/state/state.js';
import { known } from '../docs/js/state/ledger.js';
import * as market from '../docs/js/actions/market_actions.js';
import { rest } from '../docs/js/actions/inn_actions.js';
import { Fight, prospects, canFeed, canParley, appetite, chanceToRun, chanceToFeed } from '../docs/js/actions/encounter_actions.js';
import { waysTo, Leg, townsInReach } from '../docs/js/actions/travel_actions.js';
import * as town_actions from '../docs/js/actions/town_actions.js';
import { suspects } from '../docs/js/concepts/quests/ascend.js';
import { questsShowing } from '../docs/js/concepts/wonders.js';
import { takeOn, canProvide, payFor } from '../docs/js/concepts/errands.js';
import { Delve } from '../docs/js/actions/dungeon_actions.js';

export class Bot {
  constructor({ delves = true, errands = true } = {}) {
    this.delves = delves;
    this.errands = errands;
    this.log = [];
    this.deaths = [];
  }

  /** What this bot thinks a good will fetch somewhere. */
  guess(town, good) {
    const prior = GOODS[good].price * BIOME_PRICE[good][town.biome];
    const entry = known(town.name, good);
    if (!entry) return prior;
    const trust = Math.exp(-entry.age / 30) * 0.8;
    return prior * (1 - trust) + entry.price * trust;
  }

  visit(town) {
    const { adventurer: me } = journey;
    if (town_actions.searchChance(town) && luck.chance(town_actions.searchChance(town))) {
      if (!town_actions.slipBy().success) town_actions.beSearched();
    }
    town_actions.arrive(town);
    if (me.life < me.maxLife * 0.75) rest(town);
    for (let i = 0; i < 5; i++) if (!town_actions.talk(town).success) break;
    for (const errand of canProvide(town)) payFor(errand);
    this.quests(town);
    this.outfit(town);
    this.sell(town);
    const goal = this.plan(town);
    return goal;
  }

  quests(town) {
    for (const where of ['town', 'market']) {
      for (const quest of questsShowing(where, town)) {
        const scene = quest.begin();
        const choice = scene.choices?.find(option => !option.needs?.());
        if (choice && journey.adventurer.money > 700) choice.run();
      }
    }
  }

  outfit(town) {
    const { adventurer: me } = journey;
    if (town_actions.hasOutfitter(town)) {
      for (const item of town_actions.wares(town)) {
        const share = item.slot === 'carrier' ? 0.4 : 0.22;
        if (item.price < me.money * share) town_actions.buyGear(item);
      }
    }
    while (me.kit.draught < 2 && me.money > 250) town_actions.buyKit('draught');
    while (me.kit.herring < 1 && me.money > 300) town_actions.buyKit('herring');
    const lesson = town_actions.lessonOffer(town);
    if (lesson?.fee && lesson.fee < me.money * 0.15) town_actions.takeLesson(town);
    if (town.guest && me.companions.length < 2 && me.money > 1500) town_actions.hire(town);
  }

  reachable(town) {
    return townsInReach().map(entry => {
      const ways = waysTo(entry.town);
      const way = ways.land && ways.sea ? (ways.land.days <= ways.sea.days ? ways.land : ways.sea) : ways.land || ways.sea;
      return { ...entry, way };
    }).filter(entry => entry.way && entry.way.fare < journey.adventurer.money * 0.3);
  }

  sell(town) {
    const { adventurer: me } = journey;
    const near = townsInReach().map(entry => entry.town);
    for (const good of GOOD_KEYS) {
      if (good === 'rubies' || !me.goods[good]) continue;
      const here = town.market.sellPrice(good);
      const elsewhere = Math.max(0, ...near.map(other => this.guess(other, good) * me.sellingRate()));
      if (here >= elsewhere * 0.88 || me.money < 60) market.sell(town, good, Infinity);
    }
  }

  plan(town) {
    const { adventurer: me } = journey;
    const wantRubies = me.worth > 14000;
    // Rubies are the point, so buy them whenever there's money to spare.
    if (wantRubies && town.market.price('rubies') < (me.worth > 90000 ? 1400 : 1150)) {
      const spare = Math.max(0, me.money - Math.max(me.worth > 105000 ? 3000 : 8000, Math.min(22000, (110000 - me.worth) * 0.5)));
      const n = Math.floor(spare / town.market.price('rubies'));
      if (n > 0) market.buy(town, 'rubies', n);
    }
    if (me.goods.rubies >= 100) {
      const maybe = suspects();
      const target = maybe.length < 8 ? maybe : null;
      if (target) this.target = target;
    }
    let best = null;
    for (const entry of this.reachable(town)) {
      const basket = this.basket(town, entry.town);
      // Bigger places have more to sell and more to spend, unless you've just been.
      const size = Math.min(1.5, entry.town.population ** 0.45 / 60);
      const rested = entry.town.visited === null ? 1 : 1 - Math.exp(-(journey.day - entry.town.visited) / 12);
      const prospect = Math.min(9000, 20 + me.worth * 0.16) * size * rested;
      let worth = basket.profit + prospect - entry.way.fare;
      if (this.target) {
        const goal = this.target.reduce((a, b) => (Math.hypot(a.x - town.x, a.y - town.y) < Math.hypot(b.x - town.x, b.y - town.y) ? a : b));
        worth = -Math.hypot(goal.x - entry.town.x, goal.y - entry.town.y) - 300 * (journey.path.slice(-6).filter(([name]) => name === entry.town.name).length);
      } else if (this.errands) {
        const errand = town.board?.errands.find(e => e.to === entry.town.name && e.type !== 'procure' && e.type !== 'bounty');
        if (errand) worth += (errand.pay || errand.rubies * 1000) * 0.9;
      }
      worth /= this.target ? 1 : 2 + entry.way.days;
      if (!best || worth > best.worth) best = { ...entry, basket, worth };
    }
    if (!best) return null;
    if (this.errands && !this.target) {
      const errand = town.board?.errands.find(e => e.to === best.town.name && e.type !== 'procure' && e.type !== 'bounty');
      if (errand && errand.weight < me.spareCapacity) takeOn(town, errand);
    }
    for (const [good, n] of best.basket.items) market.buy(town, good, n);
    return best;
  }

  basket(town, destination) {
    const { adventurer: me } = journey;
    let { money } = me;
    if (money > 200) money *= 0.94;
    let room = me.spareCapacity;
    let purse = destination.population ** 0.82 * 45 + 300;
    const items = [];
    let profit = 0;
    const rate = me.sellingRate();
    const ranked = GOOD_KEYS.filter(good => good !== 'rubies' && (good !== 'relics' || me.skill('stealth') > 4))
      .map(good => ({ good, price: town.market.price(good), gain: this.guess(destination, good) * rate / town.market.price(good) - 1 }))
      .filter(entry => entry.gain > 0.08 && town.market.available(entry.good))
      .sort((a, b) => b.gain * (b.price > 5 ? 1 : 0.8) - a.gain * (a.price > 5 ? 1 : 0.8));
    for (const { good, price, gain } of ranked) {
      const { weight } = GOODS[good];
      const n = Math.floor(Math.min(town.market.quantity(good), money / price, weight ? room / weight : Infinity, purse / (price * (1 + gain))));
      if (n < 1) continue;
      items.push([good, n]);
      money -= n * price;
      room -= n * weight;
      purse -= n * price * (1 + gain);
      profit += n * price * gain;
    }
    return { items, profit };
  }

  /** @returns {boolean} whether it survived */
  encounter(foe, options = {}) {
    const { adventurer: me } = journey;
    const fight = new Fight(foe, options);
    fight.bounty = options.bounty;
    fight.opening();
    for (let i = 0; !fight.over && i < 80; i++) {
      if (fight.toll) {
        if (fight.toll < me.money * 0.12) { fight.payToll(); break; }
        fight.toll = null;
      }
      const [mood] = prospects(foe);
      if (me.life < me.maxLife * 0.4 && me.kit.draught > 0 && mood !== 'easy') fight.drinkDraught();
      else if (mood === 'deadly' && me.kit.herring > 0) fight.throwHerring();
      else if (mood === 'deadly' && canFeed(foe) && me.goods.food >= appetite(foe) && chanceToFeed(foe) > chanceToRun(foe)) fight.feed();
      else if (mood === 'deadly' && canParley(foe) && i === 0) fight.parley();
      else if (mood === 'deadly') fight.run();
      else fight.fight();
    }
    if (fight.over === 'dead') { this.deaths.push([journey.day, foe.key]); return false; }
    return true;
  }

  /** @returns {boolean} */
  scene(scene, leg) {
    const options = (scene.choices || []).filter(choice => !choice.needs?.());
    if (!options.length) return true;
    const good = options.filter(choice => !choice.odds || choice.odds() > 0.55);
    const outcome = luck.sample(good.length ? good : options).run();
    if (outcome.days) leg.delay(outcome.days);
    if (outcome.skip) leg.skip(outcome.skip);
    if (outcome.fight) return this.encounter(town_foe(outcome.fight));
    return true;
  }

  travel(way) {
    const leg = new Leg(way);
    for (;;) {
      const stop = leg.goOn();
      if (stop.kind === 'arrived') return true;
      if (stop.kind === 'foe' && !this.encounter(stop.foe, { bounty: stop.bounty })) return false;
      if (stop.kind === 'happening' && !this.scene(stop.scene, leg)) return false;
    }
  }

  delve(town) {
    const { adventurer: me } = journey;
    if (!this.delves || me.skill('swordfighting') + me.blade < 6 || me.life < me.maxLife * 0.9 || me.maxLife < 27) return true;
    for (const dungeon of Object.values(journey.dungeons)) {
      if (!dungeon.known || (this.wary?.[dungeon.name] ?? 0) > journey.day || (dungeon.cleared !== null && journey.day - dungeon.cleared < 60)) continue;
      const way = waysTo(dungeon).land;
      if (!way || way.days > 4) continue;
      while (me.kit.draught < 6 && me.canAfford(60)) town_actions.buyKit('draught');
      if (!this.travel(way)) return false;
      journey.at = dungeon.name;
      (this.wary ||= {})[dungeon.name] = journey.day + 50;
      const delve = new Delve(dungeon);
      while (!delve.cleared && (me.life > me.maxLife * 0.6 || me.kit.draught > 1)) {
        while (me.life < me.maxLife - 11 && me.kit.draught > 0) { me.kit.draught--; me.heal(12); }
        const { fight } = delve.descend();
        const alive = this.encounter(fight.foe);
        if (!alive) return false;
        if (fight.foe.life <= 0) delve.plunder(); else break;
      }
      const back = townsInReach()[0]?.town || town;
      const home = waysTo(back);
      if (!this.travel(home.land || home.sea)) return false;
      this.visit(back);
      return 'moved';
    }
    return true;
  }
}

import { meet } from '../docs/js/concepts/foes.js';
const town_foe = key => meet(key, luck);
