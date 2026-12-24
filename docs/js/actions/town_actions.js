import { success, failure } from './action.js';
import { journey, luck, tell } from '../state/state.js';
import { save } from '../state/saves.js';
import { noteMarket } from '../state/ledger.js';
import { passDays } from '../state/calendar.js';
import { townsInReach } from './travel_actions.js';
import { postErrands, settleErrands } from '../concepts/errands.js';
import { wakeQuests } from '../concepts/wonders.js';
import { lookAround } from '../concepts/quests/ascend.js';
import { gossip, birdsong, NOTHING_NEW } from '../concepts/rumours.js';
import { strictness } from '../concepts/events.js';
import { COMPANIONS, PARTY_SIZE } from '../concepts/companions.js';
import { LADDERS, KIT, nextUp } from '../concepts/gear.js';
import { MASTERS, BEST_TAUGHT, feeFor } from '../concepts/masters.js';
import { MONEY } from '../concepts/goods.js';
import { clamp } from '../utilities/noise.js';

/** Walk in through the gate. Everything a town does on seeing you happens here. */
export function arrive(town) {
  const { adventurer } = journey;
  journey.at = town.name;
  town.visits += 1;
  town.firstVisit = town.visits === 1;
  town.visited = journey.day;
  town.talks = 0;
  journey.path.push([town.name, journey.day]);
  town.market.refresh();
  noteMarket(town);
  lookAround(town);
  wakeQuests(town);
  for (const text of settleErrands(town)) tell(text, 'good');
  if (adventurer.has('little_bird')) {
    const song = birdsong(town);
    if (song) tell(song);
  }
  if (adventurer.travelsWith('mustela')) {
    const n = luck.between(2, 6 + Math.round(Math.log10(town.population) * 4));
    adventurer.getPaid(n);
    tell(`Mustela has found ${n} ${MONEY}. You don't ask where.`);
  }
  if (adventurer.has('white_elephant') && town.firstVisit) tell('People come out to look at the elephant.');
  inviteGuest(town);
  postErrands(town, townsInReach());
  save();
}

// ---- The watch ----

/** How likely you are to be stopped at the gate. Only if you've something to hide. */
export function searchChance(town) {
  const { adventurer } = journey;
  if (!adventurer.goods.relics || town.population <= 400) return 0;
  const size = Math.log10(town.population) - 2; // 0.6 for a small town, 3.4 for the metropolis
  return clamp((0.07 + 0.055 * size + 0.05 * adventurer.suspicion) * strictness(town.event) * (adventurer.travelsWith('vulpes') ? 0.5 : 1), 0, 0.85);
}

export const chanceToSlipBy = () => clamp(0.25 + 0.09 * journey.adventurer.skill('stealth'), 0.1, 0.92);
export const chanceToBribe = () => clamp(0.3 + 0.09 * journey.adventurer.skill('streetwise') + (journey.adventurer.has('silver_tongue') ? 0.15 : 0), 0.1, 0.95);
export const bribe = () => Math.round(journey.adventurer.goods.relics * 45 + 20 + journey.adventurer.money * 0.03);

export function beSearched() {
  const { adventurer } = journey;
  const n = adventurer.unload('relics', Infinity);
  const fine = Math.min(adventurer.money, Math.round(n * 40 + adventurer.money * 0.05));
  adventurer.pay(fine);
  adventurer.suspicion += 1;
  return success(`They find ${n === 1 ? 'the relic' : `all ${n} relics`} in no time at all. ${n === 1 ? 'It\'s' : 'They\'re'} "evidence" now. You're fined ${fine} ${MONEY}, and sent on your way with a warning.`);
}

export function slipBy() {
  const { adventurer } = journey;
  if (luck.chance(chanceToSlipBy())) {
    if (adventurer.practise('stealth', 4)) tell(`Your stealth is now ${adventurer.skills.stealth}.`, 'good');
    return success('You join the back of a funeral, look sad, and walk in past them.');
  }
  adventurer.suspicion += 1.5;
  return failure('"Going somewhere?" says a voice, just behind your ear.');
}

export function payBribe() {
  const { adventurer } = journey;
  const cost = bribe();
  if (luck.chance(chanceToBribe())) {
    adventurer.pay(Math.min(cost, adventurer.money));
    if (adventurer.practise('streetwise', 4)) tell(`Your streetwise is now ${adventurer.skills.streetwise}.`, 'good');
    return success('"For the widows and orphans," you say. "They\'ll be very grateful," says the sergeant, who has neither.');
  }
  adventurer.suspicion += 1;
  return failure('"Are you trying to bribe an officer of the watch?" says the sergeant, loudly. Behind him, his sergeant is watching.');
}

// ---- The townsfolk ----

export function talk(town) {
  const news = gossip(town);
  if (!news) return failure(NOTHING_NEW);
  return success(news.text, { news });
}

// ---- Company ----

function inviteGuest(town) {
  if (town.guest && town.guest.until >= journey.day && !journey.adventurer.travelsWith(town.guest.key)) return;
  town.guest = null;
  if (journey.day < 6 || town.population < 200 || !luck.chance(0.3)) return;
  const taken = new Set([...journey.adventurer.companions, ...Object.values(journey.towns).filter(other => other.guest && other.guest.until >= journey.day).map(other => other.guest.key)]);
  const free = Object.keys(COMPANIONS).filter(key => !taken.has(key) && (key !== 'panthera' || journey.adventurer.worth > 4000));
  if (free.length) town.guest = { key: luck.sample(free), until: journey.day + luck.between(6, 20) };
}

export function hire(town) {
  const { key } = town.guest;
  const { name, fee } = COMPANIONS[key];
  const { adventurer } = journey;
  if (adventurer.companions.length >= PARTY_SIZE) return failure('You already have as much company as you can stand.');
  if (!adventurer.canAfford(fee)) return failure(`${name} wants ${fee} ${MONEY} up front, and you don't have it.`);
  adventurer.pay(fee);
  adventurer.companions.push(key);
  town.guest = null;
  return success(`You pay ${fee} ${MONEY}, and shake on it. ${name} is travelling with you.`);
}

export function partWith(key) {
  const { adventurer } = journey;
  adventurer.companions = adventurer.companions.filter(other => other !== key);
  return success(`You and ${COMPANIONS[key].name} go your separate ways.`);
}

// ---- Masters ----

export function lessonOffer(town) {
  if (!town.master) return null;
  const { skills } = journey.adventurer;
  const level = skills[town.master];
  return { skill: town.master, level, fee: level < BEST_TAUGHT ? feeFor(level) : null, ...MASTERS[town.master] };
}

export function takeLesson(town) {
  const { adventurer } = journey;
  const { skill, fee, name, lesson } = lessonOffer(town);
  if (!fee) return failure(`"There's nothing more I can teach you," says ${name}, and seems to mean it kindly.`);
  if (!adventurer.canAfford(fee)) return failure(`${name} teaches for ${fee} ${MONEY}, and not for less.`);
  adventurer.pay(fee);
  adventurer.skills[skill] += 1;
  adventurer.practice[skill] = 0;
  passDays(3);
  return success(`${lesson} Your ${skill} is now ${adventurer.skills[skill]}.`);
}

// ---- The outfitter ----

export const hasOutfitter = town => town.population > 500;

const mostExpensive = town => (town.population > 20000 ? Infinity : town.population > 3000 ? 6000 : 1600);

/** What's hanging up in the shop: the next step up from what you've got, if they run to it. */
export function wares(town) {
  const { gear } = journey.adventurer;
  const items = [];
  for (const slot of ['blade', 'armour', 'carrier']) {
    if (slot === 'blade' && gear.blade === 'stone') continue;
    let current = gear[slot];
    for (let step = 0; step < 2; step++) {
      const next = nextUp(slot, current);
      if (!next || next === 'stone') break;
      const item = LADDERS[slot][next];
      if (item.price > mostExpensive(town)) break;
      items.push({ slot, key: next, ...item, price: Math.max(1, item.price - tradeIn(slot, gear[slot])) });
      current = next;
    }
  }
  return items;
}

export const tradeIn = (slot, key) => Math.round(LADDERS[slot][key].price * 0.4);

export function buyGear(item) {
  const { adventurer } = journey;
  if (!adventurer.canAfford(item.price)) return failure(`You can't afford ${item.name}.`);
  const old = LADDERS[item.slot][adventurer.gear[item.slot]];
  adventurer.pay(item.price);
  adventurer.gear[item.slot] = item.key;
  return success(`You have ${item.name}.${old.price ? ` They take ${old.name} in part exchange.` : ''}`);
}

export function buyKit(key, n = 1) {
  const { adventurer } = journey;
  const { price, name, many } = KIT[key];
  if (!adventurer.canAfford(price * n)) return failure(`Sorry, you don't have enough ${MONEY}.`);
  adventurer.pay(price * n);
  adventurer.kit[key] += n;
  return success(`You have ${adventurer.kit[key]} ${adventurer.kit[key] === 1 ? name : many}.`);
}
