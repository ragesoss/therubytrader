import { BIOMES } from './biome.js';
import { Market } from './market.js';
import { describeHere } from './events.js';
import { TOWN_NAMES } from './namesakes.js';
import { hashUnit } from '../utilities/random.js';
import { number } from '../utilities/words.js';

// [most people, adjective, noun, picture]
const SIZES = [
  [100, 'a tiny', 'village', 'village-tiny'],
  [200, 'a small', 'village', 'village-small'],
  [300, 'a modest', 'village', 'village-medium'],
  [500, 'a bustling', 'village', 'village-large'],
  [800, 'a small', 'town', 'town-small'],
  [2000, 'a modest', 'town', 'town-medium'],
  [3000, 'a large', 'town', 'town-large'],
  [5000, 'a small', 'city', 'city-small'],
  [10000, 'a busy', 'city', 'city-medium'],
  [15000, 'a teeming', 'city', 'city-large'],
  [20000, 'an expansive', 'city', 'city-large'],
  [80000, 'an enormous', 'city', 'city-large'],
  [Infinity, 'a seemingly endless', 'metropolis', 'metropolis']
];

// Plans drawn for a place by the water, where there is one.
const BY_THE_SEA = {
  'village-medium': 'coast-village-medium', 'village-large': 'coast-village-medium',
  'town-medium': 'coast-town-medium', 'town-large': 'coast-town-large',
  'city-small': 'coast-city-small', 'city-medium': 'coast-city-medium', 'city-large': 'coast-city-large'
};
const BY_A_RIVER = {
  'village-medium': 'river-village-medium', 'village-large': 'river-village-large',
  'town-small': 'river-town-small', 'town-medium': 'river-town-medium', 'town-large': 'river-town-medium',
  'city-small': 'river-city-small', 'city-medium': 'river-city-small'
};

export class Town {
  constructor(fields) {
    Object.assign(this, {
      visited: null,   // the day you were last here
      visits: 0,
      event: null,
      stock: {}, purse: 0, marketDay: null, pressure: {}, leaning: null,
      board: null,     // errands on offer
      talks: 0         // how much you've been told this visit
    }, fields);
  }

  static revive(data) { return Object.assign(Object.create(Town.prototype), data); }

  get market() { return new Market(this); }

  get size() { return SIZES.find(([most]) => this.population <= most); }

  get isVillage() { return this.population <= 500; }

  get isCity() { return this.population > 3000; }

  /** "Flossvale, a small riverside town of 742" */
  get description() {
    const [, adjective, noun] = this.size;
    return `${this.name}, ${adjective} ${BIOMES[this.biome].adjective} ${noun} of ${number(this.population)}`;
  }

  get kind() { return `${this.size[1]} ${BIOMES[this.biome].adjective} ${this.size[2]}`; }

  get namesake() { return TOWN_NAMES[this.name]; }

  get news() { return this.event ? describeHere(this.event) : null; }

  /** Which plan to show, and which way up to hang it, so that few look alike. */
  get picture() {
    const plain = this.size[3];
    let image = plain;
    if (this.biome === 'coast' || (this.harbour && this.biome !== 'river')) image = BY_THE_SEA[plain] || plain;
    else if (this.biome === 'river' || this.biome === 'lake') image = BY_A_RIVER[plain] || plain;
    if (image === 'city-medium') image = hashUnit(this.seed, 40) < 0.5 ? 'city-small' : 'city-large';
    if (this.population > 45000 && this.population <= 80000 && image === 'coast-city-large') image = 'coast-city-huge';
    return { image, turn: Math.floor(hashUnit(this.seed, 41) * 4), flip: hashUnit(this.seed, 42) < 0.5 };
  }
}
