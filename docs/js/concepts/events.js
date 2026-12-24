import { be, isMany } from './goods.js';

// Things that happen to towns. While one lasts it bends prices, and news of it
// travels. `goods` multiplies prices, `supply` multiplies what's on the shelves.

const COLD = ['snow', 'tundra', 'taiga', 'glacier', 'mountain', 'shrubland', 'grassland', 'temperate_desert', 'temperate_deciduous_forest', 'temperate_rain_forest'];
const FARMS = ['grassland', 'river', 'temperate_deciduous_forest', 'shrubland', 'tropical_seasonal_forest', 'temperate_rain_forest', 'lake'];
const DIGS = ['mountain', 'wasteland', 'tundra', 'tropical_rain_forest', 'temperate_desert'];

export const EVENTS = {
  famine: {
    fits: () => true, lasts: [12, 26], weight: 5,
    goods: { food: 3.2, wheat: 2.7, salt: 1.35, hide: 0.85 }, supply: { food: 0.1, wheat: 0.12 },
    here: 'There is famine here. People look at your pack, and then at you.',
    heard: 'The harvest failed in %s. They\'re paying triple for food, and wheat\'s not far behind.'
  },
  harvest: {
    fits: town => FARMS.includes(town.biome), lasts: [10, 20], weight: 5,
    goods: { wheat: 0.45, food: 0.5, wine: 0.62 }, supply: { wheat: 3, food: 3, wine: 2.2 },
    here: 'The harvest is in, and it is absurd. There is wheat in the chapel.',
    heard: 'They\'ve had such a harvest in %s that they\'re stacking wheat in the chapel. You could name your price.'
  },
  frost: {
    fits: town => COLD.includes(town.biome), lasts: [10, 24], weight: 5,
    goods: { furs: 1.8, cloth: 1.75, wine: 1.35 }, supply: { furs: 0.3, cloth: 0.3 },
    here: 'A hard frost has settled on the town and does not mean to leave. Everyone is wearing everything they own.',
    heard: 'It\'s bitter cold in %s. They\'ll give you nearly double for furs, or cloth, or anything with sleeves.'
  },
  festival: {
    fits: () => true, lasts: [6, 12], weight: 5,
    goods: { wine: 1.95, food: 1.55, spice: 1.4 }, supply: { wine: 0.4 },
    here: 'It\'s festival time. There is bunting. Somebody is being a horse.',
    heard: '%s has its festival on, and they\'re running out of wine. Imagine it.'
  },
  wedding: {
    fits: town => town.population > 800, lasts: [10, 18], weight: 3,
    goods: { rubies: 1.42, silver: 1.6, cloth: 1.7, wine: 1.5 }, supply: { rubies: 0.5 },
    here: 'There\'s to be a grand wedding. The happy couple haven\'t been seen for days, but the caterers are everywhere.',
    heard: 'A grand wedding in %s! They want rubies, silver, good cloth: anything that catches the light.'
  },
  vein: {
    fits: town => DIGS.includes(town.biome), lasts: [12, 24], weight: 4,
    goods: { rubies: 0.62, silver: 0.55, tools: 1.7 }, supply: { rubies: 3, silver: 3, tools: 0.4 },
    here: 'They have struck a new vein, and nobody has slept. There are rubies in the gutters. (You check. There are not.)',
    heard: 'They\'ve struck a rich vein in %s. Rubies and silver, cheap as chips, and not a sharp pick left in the place.'
  },
  muster: {
    fits: town => town.population > 300, lasts: [10, 22], weight: 4,
    goods: { tools: 1.9, hide: 1.75, food: 1.4 }, supply: { tools: 0.2, hide: 0.3 },
    here: 'The town is mustering its militia, on account of orcs. Boys of fifteen are practising being tall.',
    heard: '%s is mustering against the orcs. They\'ll take all the tools and hide you can carry.'
  },
  shipwreck: {
    fits: town => town.harbour, lasts: [6, 12], weight: 3, chance: ['cloth', 'wine', 'spice', 'tools', 'salt'],
    goods: {}, supply: {},
    here: 'A ship went down on the rocks, and the whole town is very sorry and very busy. There %is %g everywhere, going for half nothing.',
    heard: 'A ship broke up off %s, and it was full of %g. You never saw a town mourn so quickly.'
  },
  crackdown: {
    fits: town => town.population > 1500, lasts: [10, 20], weight: 3, strict: 2.6,
    goods: { relics: 1.75 }, supply: { relics: 0.1 },
    here: 'There are yellowjackets on every corner, looking for smugglers and looking pleased about it.',
    heard: 'The watch is cracking down in %s. A relic\'s worth a fortune there, if you can get it past the gate.'
  },
  antiquaries: {
    fits: town => town.population > 1000, lasts: [10, 20], weight: 3, strict: 0.4,
    goods: { relics: 1.65 }, supply: { relics: 0.4 },
    here: 'The Society of Antiquaries is meeting here, and the watch has been told to look at the ceiling.',
    heard: 'The antiquaries are all in %s, buying relics by the armful. Even the watch is looking the other way.'
  },
  strike: {
    fits: town => ['mountain', 'wasteland', 'temperate_desert', 'tundra'].includes(town.biome), lasts: [8, 18], weight: 3,
    goods: { silver: 1.55, rubies: 1.3, tools: 0.55, food: 1.4 }, supply: { silver: 0.1, rubies: 0.1, tools: 2 },
    here: 'The miners are out on strike. They have a brazier, a banner, and a point.',
    heard: 'The miners are out in %s. No silver to be had, and they\'re selling the tools to pay for dinner.'
  },
  fever: {
    fits: () => true, lasts: [10, 20], weight: 3,
    goods: { spice: 1.6, wine: 1.5, salt: 1.4, food: 0.85 }, supply: { spice: 0.3 },
    here: 'There is fever in the town, and every physician has a different cure. All of them cost a great deal of spice.',
    heard: 'They\'ve the sweating fever in %s, and the physicians are prescribing spice. By the pound.'
  },
  caravan: {
    fits: town => !town.harbour || town.population > 500, lasts: [5, 10], weight: 4,
    goods: { spice: 0.64, cloth: 0.62, furs: 0.7 }, supply: { spice: 3, cloth: 2.5, furs: 2 },
    here: 'A caravan is camped in the square: spices, bolts of cloth, furs, and one camel that has taken against you.',
    heard: 'There\'s a caravan in %s, selling spice and cloth and furs for next to nothing. Mind the camel.'
  },
  fair: {
    fits: () => true, lasts: [6, 12], weight: 4,
    goods: { hide: 1.75, salt: 1.5, tools: 1.3 }, supply: { hide: 0.4 },
    here: 'It\'s the tanners\' fair. You would have known that with your eyes shut.',
    heard: 'The tanners are holding their fair in %s. They want hides, and salt to cure them. Stand upwind.'
  },
  fashion: {
    fits: town => town.population > 1000, lasts: [12, 26], weight: 4, chance: ['furs', 'cloth', 'spice', 'silver', 'hide'],
    goods: {}, supply: {}, craze: true,
    here: 'Everyone who is anyone here has discovered %g, and everyone else is trying to buy some.',
    heard: 'It\'s all %g in %s this season. They\'ll pay silly money. Next month it\'ll be something else.'
  },
  glut: {
    fits: () => true, lasts: [8, 16], weight: 4, chance: ['tools', 'hide', 'wine', 'furs', 'salt', 'cloth', 'silver'],
    goods: {}, supply: {},
    here: 'Somebody has ordered far too %much %g. They are being very cheerful about it.',
    heard: 'Somebody in %s misplaced a comma, and now there %is %g to the rafters. They\'d thank you to take %it away.'
  }
};

const LOW = { price: 0.52, supply: 2.8 };
const HIGH = { price: 1.75, supply: 0.4 };

/** Start something in a town. */
export function begin(town, day, random, only = null) {
  const table = Object.entries(EVENTS).filter(([key, e]) => e.fits(town) && (!only || only.includes(key))).map(([key, e]) => [key, e.weight]);
  if (!table.length) return null;
  const kind = random.weighted(table);
  const event = EVENTS[kind];
  const goods = { ...event.goods };
  const supply = { ...event.supply };
  let good = null;
  if (event.chance) {
    good = random.sample(event.chance);
    const swing = event.craze ? HIGH : LOW;
    goods[good] = swing.price;
    supply[good] = swing.supply;
  }
  return { kind, good, goods, supply, from: day, until: day + random.between(...event.lasts) };
}

const fill = (text, good) => text.replace('%g', good)
  .replace('%is', be(good)).replace('%much', isMany(good) ? 'many' : 'much').replace('%it', isMany(good) ? 'them' : 'it');

export const describeHere = event => fill(EVENTS[event.kind].here, event.good);
export const describeFrom = (event, town) => fill(EVENTS[event.kind].heard.replace('%s', town), event.good);
export const strictness = event => (event && EVENTS[event.kind].strict) || 1;
