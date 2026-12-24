import { journey, setJourney, setWorld, luck } from './state.js';
import { VERSION } from './saves.js';
import { Random } from '../utilities/random.js';
import { Adventurer } from '../concepts/adventurer.js';
import { Town } from '../concepts/town.js';
import { Dungeon } from '../concepts/dungeon.js';
import { MASTERS } from '../concepts/masters.js';
import { begin } from '../concepts/events.js';
import { chooseGate } from '../concepts/quests/ascend.js';
import { placeQuests } from '../concepts/wonders.js';
import { noteHearsay } from './ledger.js';
import { GOOD_KEYS } from '../concepts/goods.js';

/** Set somebody down in Flossvale with a hundred copper and a kitchen knife. */
export function beginJourney({ name, look, strongest, mode = 'normal', world, dice = `${Date.now()} ${Math.random()}` }) {
  const random = new Random(`${name} ${dice}`);
  setWorld(world);
  const towns = Object.fromEntries(Object.entries(world.towns).map(([key, town]) => [key, new Town({ ...town })]));
  const dungeons = Object.fromEntries(Object.entries(world.dungeons).map(([key, dungeon]) => [key, new Dungeon({ ...dungeon })]));
  setJourney({
    version: VERSION,
    id: random.next().toString(36) + random.next().toString(36),
    mode, isle: world.name, day: 1,
    rng: [random.next(), random.next(), random.next(), 1],
    adventurer: new Adventurer({ name, look, strongest }),
    towns, dungeons,
    at: 'Flossvale',
    gate: chooseGate(towns, random, town => world.connected(towns.Flossvale, town)),
    gateFound: false, clues: [], ruledOut: [],
    quests: placeQuests(towns, random),
    ledger: {}, rumours: [], heard: {}, errands: [],
    seen: {}, lately: [], news: [], tally: {},
    path: [], over: null, begun: Date.now(), savedAt: Date.now()
  });

  // The isle was busy before you turned up.
  for (const town of Object.values(towns)) {
    if (town.name !== 'Flossvale' && luck.chance(0.2)) {
      town.event = begin(town, -luck.between(0, 8), luck);
      if (town.event.until < 3) town.event = null;
    }
  }
  appointMasters(towns, random);

  // You grew up here, so you have some idea what things cost down the road.
  const { Flossvale: home } = towns;
  const nearest = Object.values(towns).filter(town => town !== home)
    .sort((a, b) => Math.hypot(a.x - home.x, a.y - home.y) - Math.hypot(b.x - home.x, b.y - home.y)).slice(0, 4);
  for (const town of nearest) {
    for (const good of GOOD_KEYS) if (good !== 'relics' && good !== 'rubies') noteHearsay(town, good, town.market.price(good), 0);
  }
  return journey;
}

function appointMasters(towns, random) {
  const places = random.shuffle(Object.values(towns).filter(town => town.population > 400 && town.name !== 'Flossvale'));
  for (const skill of Object.keys(MASTERS)) {
    for (let i = 0; i < 3 && places.length; i++) places.pop().master = skill;
  }
}

/** Wake up a saved journey's dungeons (saves.js sees to everybody else). */
export function reviveDungeons() {
  for (const [name, dungeon] of Object.entries(journey.dungeons)) journey.dungeons[name] = Dungeon.revive(dungeon);
}
