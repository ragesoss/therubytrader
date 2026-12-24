import { journey, luck } from '../state/state.js';
import { GOODS, GOOD_KEYS, count, MONEY } from './goods.js';
import { FOES } from './foes.js';

// Work for people without the capital to be merchants yet.

const PARCELS = [
  ['a crate of candles', 14], ['a sealed letter', 0], ['a wedding cake', 12], ['a stuffed pike', 6],
  ['a grandfather clock', 45], ['a barrel of eels', 40], ['a box marked DO NOT OPEN', 10], ['a pair of trousers, washed', 1],
  ['a marble bust of the mayor', 60], ['a jar of leeches', 4], ['a harp', 25], ['a very small throne', 30],
  ['twelve jars of plums', 18], ['a hive of bees, asleep', 15], ['a wheel of cheese', 35], ['a bishop\'s hat', 2],
  ['a bag of someone else\'s teeth', 1], ['an anvil', 80], ['a stained-glass window of a whale', 28], ['a coffin (empty)', 50],
  ['forty tulip bulbs', 6], ['a love letter, returned', 0], ['a weathercock', 8], ['a map of somewhere else', 1]
];

const PASSENGERS = [
  'a nervous notary', 'a bishop travelling under another name', 'a bride with second thoughts',
  'a tax collector, who asks you not to mention it', 'a poet, who does', 'twins who aren\'t speaking',
  'a boy sent to live with his aunt', 'an aunt sent to fetch him back', 'a man who says he\'s the rightful king',
  'a midwife in a hurry', 'an astrologer who already knew you\'d say yes'
];

// What it's worth to be rid of one.
const BOUNTIES = {
  wolf: 45, bear: 85, giant_spider: 80, crocodile: 75, ogre: 100, giant_scorpion: 80, walking_tree: 110, bandit: 60,
  marsh_ghoul: 190, yeti: 190, gryphon: 230, wraith: 220, orc_warlord: 260, troll: 240, jinn: 280
};

/** Put up notices, if the board is stale. `routes` lists towns in reach, with how hard they are to get to. */
export function postErrands(town, routes) {
  if (town.board && journey.day - town.board.day < 7) return;
  const errands = [];
  const most = town.population > 3000 ? 3 : town.population > 500 ? 3 : 2;
  const n = luck.between(journey.day < 3 ? 2 : 0, most);
  for (let i = 0; i < n && routes.length; i++) {
    const errand = compose(town, routes);
    if (errand && !errands.some(other => other.to === errand.to && other.type === errand.type)) errands.push(errand);
  }
  town.board = { day: journey.day, errands };
}

function compose(town, routes) {
  const { adventurer } = journey;
  const { town: destination, cost } = luck.sample(routes);
  const due = journey.day + Math.ceil(cost / 100) * 2 + luck.between(3, 8);
  const base = { from: town.name, to: destination.name, due };
  const kind = luck.weighted({ parcel: 5, passenger: 2.5, procure: 2.5, bounty: 2, strongbox: adventurer.worth > 3000 && town.population > 2000 ? 3 : 0 });
  if (kind === 'parcel') {
    const [item, weight] = luck.sample(PARCELS);
    const pay = Math.round((9 + cost / 10) * (1 + weight / 90) * luck.float(0.9, 1.35));
    return { ...base, type: 'parcel', item, weight, pay, task: `take ${item} to ${destination.name}` };
  }
  if (kind === 'passenger') {
    const item = luck.sample(PASSENGERS);
    const pay = Math.round((16 + cost / 7) * luck.float(0.9, 1.4));
    return { ...base, type: 'passenger', item, weight: 0, pay, risk: 1.4, task: `see ${item} safely to ${destination.name}` };
  }
  if (kind === 'strongbox') {
    const pay = cost > 420 || luck.chance(0.35) ? 2 : 1;
    return { ...base, type: 'strongbox', item: 'a strongbox', weight: 30, rubies: pay, risk: 2, task: `take a strongbox to ${destination.name}` };
  }
  if (kind === 'procure') {
    const good = luck.sample(GOOD_KEYS.filter(key => !['rubies', 'relics'].includes(key) && GOODS[key].price < Math.max(100, adventurer.worth / 3)));
    const n = Math.max(1, Math.round(luck.float(60, 130) * (adventurer.worth > 1500 ? 4 : 1) / GOODS[good].price));
    const pay = Math.round(GOODS[good].price * n * luck.float(1.45, 1.8));
    return { ...base, due: due + 14, type: 'procure', good, n, pay, item: count(good, n), task: `bring ${count(good, n)} to ${destination.name}` };
  }
  const candidates = Object.keys(BOUNTIES).filter(key => BOUNTIES[key] < 110 || adventurer.worth > 700);
  const foe = luck.sample(candidates);
  const pay = Math.round(BOUNTIES[foe] * luck.float(0.85, 1.3));
  return { ...base, due: due + 6, type: 'bounty', foe, pay, task: `kill ${FOES[foe].name} on the road to ${destination.name}` };
}

export function describe(errand) {
  const reward = errand.rubies ? count('rubies', errand.rubies) : `${errand.pay} ${MONEY}`;
  const by = `by day ${errand.due}`;
  switch (errand.type) {
    case 'parcel': return `Take ${errand.item} to ${errand.to} ${by}. ${reward}${errand.weight ? `; weighs ${errand.weight}` : ''}.`;
    case 'passenger': return `See ${errand.item} safely to ${errand.to} ${by}. ${reward}.`;
    case 'strongbox': return `Take a strongbox to ${errand.to} ${by}, and don't tell anyone. ${reward}; weighs ${errand.weight}.`;
    case 'procure': return `${errand.to} needs ${errand.item} ${by}. ${reward}.`;
    default: return `Something has to be done about ${FOES[errand.foe].name} on the road to ${errand.to}, ${by}. ${reward}, paid in ${errand.to}.`;
  }
}

export const carried = () => journey.errands.reduce((sum, errand) => sum + (errand.weight || 0), 0);

export function takeOn(town, errand) {
  town.board.errands = town.board.errands.filter(other => other !== errand);
  journey.errands.push(errand);
}

/** Settle whatever can be settled on arriving somewhere. Returns what to say about it. */
export function settleErrands(town) {
  const said = [];
  for (const errand of journey.errands.slice()) {
    if (errand.to !== town.name || errand.type === 'procure') continue;
    if (errand.type === 'bounty' && !errand.done) continue;
    said.push(payFor(errand));
  }
  return said;
}

/** Things a town is waiting for that you could hand over now. */
export const canProvide = town => journey.errands.filter(errand =>
  errand.type === 'procure' && errand.to === town.name && journey.adventurer.goods[errand.good] >= errand.n);

export function payFor(errand) {
  const { adventurer } = journey;
  journey.errands = journey.errands.filter(other => other !== errand);
  journey.tally.errands = (journey.tally.errands || 0) + 1;
  if (errand.type === 'procure') adventurer.unload(errand.good, errand.n);
  if (errand.rubies) adventurer.stow('rubies', errand.rubies);
  else adventurer.getPaid(errand.pay);
  adventurer.practise('streetwise', 2);
  const reward = errand.rubies ? count('rubies', errand.rubies) : `${errand.pay} ${MONEY}`;
  switch (errand.type) {
    case 'parcel': return `You deliver ${errand.item}, and are paid ${reward}.`;
    case 'passenger': return `You bring ${errand.item} safely to ${errand.to}, and are paid ${reward}.`;
    case 'strongbox': return `Someone takes the strongbox without a word and gives you ${reward}.`;
    case 'procure': return `You hand over ${errand.item}, and are paid ${reward}.`;
    default: return `The people of ${errand.to} have heard about ${FOES[errand.foe].the}. They pay you ${reward}.`;
  }
}

/** Is there something waiting on this road that you've been paid to meet? */
export const bountyOn = (from, to) => journey.errands.find(errand =>
  errand.type === 'bounty' && !errand.done && (errand.to === to || (errand.to === from && errand.from === to)));
