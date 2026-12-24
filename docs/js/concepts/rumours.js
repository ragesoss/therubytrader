import { journey, luck } from '../state/state.js';
import { GOODS, GOOD_KEYS, MONEY, isMany } from './goods.js';
import { EVENTS, describeFrom } from './events.js';
import { QUESTS } from './wonders.js';
import { nextClue } from './quests/ascend.js';
import { noteHearsay, known } from '../state/ledger.js';
import { bearing } from '../utilities/words.js';
import { DUNGEON_NAMES } from './namesakes.js';

const LORE = [
  '"Salt\'s cheap by the sea, spice in the south, and furs in the north," says a retired trader. "That\'s all I ever knew, and it bought me this house."',
  '"Never run from a wolf," says an old shepherd. "Throw it something. Not the sheep."',
  '"You learn a lot from your first goblin," says a one-armed man. "After that they\'re much of a muchness."',
  '"The yellowjackets don\'t care what you sell," someone tells you, "as long as it isn\'t old."',
  '"A village hasn\'t the money for a cartload of silver," says a pedlar. "Take your fancy goods to the cities."',
  '"Prices come back," says a woman, not looking up from her scales. "Sell a town too much and it goes off you. Give it a fortnight."',
  '"My sister hired a wayfinder," a man says. "Never been lost since. Never been able to choose where to eat, either."',
  '"There\'s nothing like a sea voyage," says a sailor. He thinks about it. "Nothing on land, I mean. That\'s why I drink here."',
  '"If a stranger gives you a horse," says your barber, "say thank you. That\'s all. Just say thank you."',
  '"A mule," says a passing merchant, with feeling. "I wasted two years without a mule."',
  '"Immortality?" says the priest. "It\'s a hundred rubies. I know. I said that too."',
  '"The dead don\'t want your sandwiches," says the gravedigger. "I\'ve tried."',
  '"You can always leave a dungeon," an old hand tells you. "It\'s the one thing people forget to do."'
];

const TRADERS = ['a drover', 'a pedlar', 'a carter', 'a merchant with a bandaged hand', 'a woman mending a net', 'a cook', 'a sailor on the wrong day of his leave', 'the innkeeper\'s mother'];

const within = (town, leagues) => Object.values(journey.towns)
  .filter(other => other !== town && Math.hypot(other.x - town.x, other.y - town.y) < leagues);

/** How much a town has to say for itself in one visit. */
export const talkative = town => 1 + (town.population > 400) + (town.population > 3000) + journey.adventurer.travelsWith('corvus');

/** One piece of news. Returns { kind, text, about?, doubtful? }, or null when they've told you everything. */
export function gossip(town) {
  if (town.talks >= talkative(town)) return null;
  town.talks += 1;
  const { adventurer } = journey;
  const street = adventurer.skill('streetwise');
  const events = within(town, 1500).filter(other => other.event && !journey.heard[`${other.name}/${other.event.kind}/${other.event.from}`]);
  const secrets = Object.entries(journey.quests).filter(([key, state]) => !state.heard && state.place !== town.name && (!QUESTS[key].ready || QUESTS[key].ready()));
  const dungeons = Object.values(journey.dungeons).filter(dungeon => !dungeon.known && Math.hypot(dungeon.x - town.x, dungeon.y - town.y) < 1300);
  const kind = luck.weighted({
    event: events.length ? 5 : 0, price: 4, clue: journey.day > 4 ? 1.6 + 0.25 * street : 0,
    secret: secrets.length ? 1.7 : 0, dungeon: dungeons.length ? 1.5 : 0, lore: 1.1
  });
  const news = { event: () => tellEvent(luck.sample(events)), price: () => tellPrice(town), clue: tellClue, secret: () => tellSecret(town, secrets), dungeon: () => tellDungeon(town, luck.sample(dungeons)), lore: tellLore }[kind]() || tellPrice(town) || tellLore();
  journey.rumours.unshift({ ...news, day: journey.day, from: town.name });
  journey.rumours.length = Math.min(journey.rumours.length, 60);
  return news;
}

/** What the little bird has to say. */
export function birdsong(town) {
  const near = within(town, 700);
  if (!near.length) return null;
  const other = luck.sample(near);
  const prices = other.market.prices();
  for (const good of GOOD_KEYS) noteHearsay(other, good, prices[good]);
  return `The little bird has been to ${other.name}, and has written down all the prices.${other.event ? ` ${describeFrom(other.event, other.name)}` : ''}`;
}

function tellEvent(other) {
  const { event } = other;
  journey.heard[`${other.name}/${event.kind}/${event.from}`] = true;
  for (const good of Object.keys(event.goods)) noteHearsay(other, good, other.market.price(good));
  return { kind: 'event', about: other.name, until: event.until, text: `"${describeFrom(event, other.name)}"` };
}

function tellPrice(town) {
  const near = within(town, 900);
  if (!near.length) return null;
  // Of a few tips anyone might pass on, people remember the remarkable one.
  let best = null;
  for (let i = 0; i < 5; i++) {
    const other = luck.sample(near);
    const good = luck.sample(GOOD_KEYS.filter(key => key !== 'relics'));
    const entry = known(other.name, good);
    if (entry && !entry.heard && entry.age < 6) continue;
    const price = other.market.price(good);
    const surprise = Math.abs(Math.log(price / GOODS[good].price)) + (town.market.available(good) ? 0.15 : 0);
    if (!best || surprise > best.surprise) best = { other, good, price, surprise };
  }
  if (!best) return null;
  const { other, good } = best;
  const doubtful = luck.chance(0.13);
  const price = doubtful ? Math.round(GOODS[good].price * luck.float(1.7, 2.3)) : best.price;
  const suspect = doubtful && journey.adventurer.has('grain_of_salt');
  if (!suspect) noteHearsay(other, good, price);
  const said = price < GOODS[good].price * 0.9
    ? `"You want to buy ${good} in ${other.name}," says ${luck.sample(TRADERS)}. "${isMany(good) ? 'They were' : 'It was'} ${price} ${MONEY} when I came through."`
    : `"I got ${price} ${MONEY} for ${good} in ${other.name}," says ${luck.sample(TRADERS)}.`;
  return { kind: 'price', about: other.name, good, doubtful: suspect, text: suspect ? `${said} You try it with a grain of salt. It isn't true.` : said };
}

function tellClue() {
  const clue = nextClue();
  return clue && { kind: 'clue', text: clue.text, left: clue.left };
}

function tellSecret(town, secrets) {
  const [key, state] = luck.sample(secrets);
  state.heard = true;
  return { kind: 'secret', about: state.place, wonder: key, text: QUESTS[key].rumour(state.place) };
}

function tellDungeon(town, dungeon) {
  dungeon.known = true;
  const way = bearing(town, dungeon);
  const text = luck.sample([
    `"There's a hole in the ground to the ${way}," says a goatherd. "${dungeon.name}, they call it. I had more goats before I found it."`,
    `Three men are planning to rob ${dungeon.name}, ${way} of here. By the third drink there are two of them, and then none. You keep the map.`,
    `"${dungeon.name}?" The table goes quiet. "Off to the ${way}. Named for ${DUNGEON_NAMES[dungeon.name].about}. You'll see why. You'll hear why."`
  ]);
  return { kind: 'dungeon', about: dungeon.name, text };
}

const tellLore = () => ({ kind: 'lore', text: luck.sample(LORE) });

export const NOTHING_NEW = 'You chat with several passersby, but you learn nothing new.';
export { EVENTS };
