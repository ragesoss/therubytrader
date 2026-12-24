import { B } from './biome.js';

export const MONEY = 'copper';

// price: what it fetches on an ordinary day     weight: in the pack
// cheap/dear: where it comes from, where it's wanted
//
// Rubies, wheat, hide, silver, cloth, tools, relics and food have been on the
// books since the first voyage. Salt, wine, furs and spice came later.
export const GOODS = {
  food: {
    price: 3, weight: 1, name: 'food', unit: 'food',
    cheap: ['grassland', 'river', 'coast', 'tropical_seasonal_forest', 'lake'],
    dear: ['mountain', 'subtropical_desert', 'snow', 'wasteland', 'tundra', 'glacier'],
    about: 'Whatever is in season, and some things that are not.'
  },
  wheat: {
    price: 5, weight: 0.5, name: 'wheat', unit: 'wheat',
    cheap: ['grassland', 'temperate_deciduous_forest', 'river', 'shrubland'],
    dear: ['subtropical_desert', 'mountain', 'snow', 'tropical_rain_forest', 'coast', 'marsh', 'tundra'],
    about: 'It grows on the plains and is eaten everywhere else.'
  },
  salt: {
    price: 12, weight: 2, name: 'salt', unit: 'salt',
    cheap: ['coast', 'subtropical_desert', 'ocean_border'],
    dear: ['taiga', 'grassland', 'mountain', 'temperate_deciduous_forest', 'temperate_rain_forest', 'snow'],
    about: 'Raked from pans by the sea. The further inland, the better the price.'
  },
  cloth: {
    price: 30, weight: 5, name: 'cloth', unit: 'cloth',
    cheap: ['grassland', 'shrubland', 'temperate_desert'],
    dear: ['tropical_rain_forest', 'marsh', 'tundra', 'snow', 'taiga', 'coast'],
    about: 'Wool off the hills, spun where there are sheep and sold where there are none.'
  },
  hide: {
    price: 45, weight: 10, name: 'hide', unit: 'hide',
    cheap: ['temperate_desert', 'shrubland', 'taiga', 'marsh', 'tropical_seasonal_forest'],
    dear: ['coast', 'river', 'mountain', 'lake'],
    about: 'Heavy, and it smells. Tanners down by the water pay well for it.'
  },
  wine: {
    price: 70, weight: 8, name: 'wine', unit: 'wine',
    cheap: ['shrubland', 'river', 'temperate_deciduous_forest'],
    dear: ['snow', 'taiga', 'tundra', 'mountain', 'coast', 'marsh', 'wasteland'],
    about: 'Vines like dry hills. Drinkers like cold nights.'
  },
  tools: {
    price: 95, weight: 20, name: 'tools', unit: 'tools',
    cheap: ['mountain', 'wasteland', 'temperate_rain_forest'],
    dear: ['tropical_rain_forest', 'marsh', 'grassland', 'subtropical_desert', 'tropical_seasonal_forest'],
    about: 'Forged near the ore. A mule helps.'
  },
  furs: {
    price: 140, weight: 8, name: 'furs', unit: 'furs',
    cheap: ['taiga', 'tundra', 'snow', 'glacier'],
    dear: ['coast', 'river', 'grassland', 'lake', 'temperate_deciduous_forest', 'mountain'],
    about: 'Trapped in the cold north and worn in every southern city, whatever the weather.'
  },
  silver: {
    price: 190, weight: 1, name: 'silver', unit: 'silver',
    cheap: ['mountain', 'wasteland', 'tundra'],
    dear: ['coast', 'river', 'tropical_seasonal_forest', 'tropical_rain_forest', 'temperate_deciduous_forest'],
    about: 'Dug out of the mountains. It hardly weighs a thing.'
  },
  spice: {
    price: 320, weight: 1, name: 'spice', unit: 'spice',
    cheap: ['tropical_rain_forest', 'tropical_seasonal_forest'],
    dear: ['taiga', 'snow', 'mountain', 'temperate_deciduous_forest', 'grassland', 'temperate_desert', 'shrubland', 'tundra'],
    about: 'Pepper, clove and turmeric from the hot south. The north will pay anything.'
  },
  relics: {
    price: 500, weight: 3, name: 'relics', unit: 'relics', illegal: true,
    cheap: ['marsh', 'subtropical_desert', 'wasteland', 'tropical_rain_forest'],
    dear: ['river', 'coast', 'grassland', 'shrubland', 'temperate_deciduous_forest'],
    about: 'Dug up at night, sold with a wink. The watch takes a dim view.'
  },
  rubies: {
    price: 1000, weight: 0, name: 'rubies', unit: 'rubies',
    cheap: ['mountain', 'tropical_rain_forest', 'wasteland'],
    dear: ['coast', 'river', 'lake'],
    about: 'They weigh nothing and are worth everything. A hundred of them, people say, are worth rather more than that.'
  }
};

export const GOOD_KEYS = Object.keys(GOODS);

/** Tools are, but silver is. */
const MANY = ['tools', 'furs', 'relics', 'rubies'];
export const isMany = good => MANY.includes(good);
export const be = good => (isMany(good) ? 'are' : 'is');

/** "1 ruby", "3 rubies", "2 food" */
export function count(good, n) {
  if (good === 'rubies') return n === 1 ? '1 ruby' : `${n} rubies`;
  if (good === 'relics') return n === 1 ? '1 relic' : `${n} relics`;
  return `${n} ${GOODS[good].name}`;
}

/** How a biome bends the price of a good: below 1 where it's made, above where it's wanted.
    The dearer the good, the more there is in it for whoever carries it. */
export const BIOME_PRICE = Object.fromEntries(GOOD_KEYS.map(good => {
  const swing = GOODS[good].price >= 70 ? 0.24 : 0.17;
  return [good, Object.fromEntries(Object.keys(B).map(biome =>
    [biome, GOODS[good].cheap.includes(biome) ? 1 - swing : GOODS[good].dear.includes(biome) ? 1 + swing : 1]))];
}));
