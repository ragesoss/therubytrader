import { journey, world, luck, tell } from '../state/state.js';
import { SEA_RANGE } from '../state/world.js';
import { BIOMES } from '../concepts/biome.js';
import { FOES, meet } from '../concepts/foes.js';
import { happen } from '../concepts/road_events.js';
import { bountyOn } from '../concepts/errands.js';
import { passDays } from '../state/calendar.js';
import { along, lengthOf, LEAGUES_A_DAY, LEAGUES_A_DAY_AT_SEA } from '../utilities/paths.js';
import { MONEY } from '../concepts/goods.js';

const STRIDE = 10; // leagues at a time
const FOE_CHANCE = 0.021; // for each stride
const HAPPENING_CHANCE = 0.0155;

export const fareFor = leagues => Math.round(6 + leagues / 14);

/** Everywhere you could walk to from here, and how hard going it would be. */
export const overlandFrom = from => world.reach(from, journey.adventurer.range, { wayfinder: journey.adventurer.travelsWith('varanus') });

const voyageFrom = from => world.reach(from, SEA_RANGE, { bySea: true });

/** How you'd get there from here: { land, sea }, either of which might not be possible. */
export function waysTo(destination, from = placeNow()) {
  const { adventurer } = journey;
  const ways = {};
  const overland = overlandFrom(from);
  const cost = overland.costTo(destination);
  if (cost <= adventurer.range) ways.land = plan(from, destination, overland, cost, false);
  if (from.harbour && destination.harbour) {
    const voyage = voyageFrom(from);
    const seaCost = voyage.costTo(destination);
    if (seaCost < Infinity) ways.sea = plan(from, destination, voyage, seaCost, true);
  }
  return ways;
}

function plan(from, to, reach, cost, bySea) {
  const { adventurer } = journey;
  const path = reach.pathTo(from, to);
  let leagues = lengthOf(path);
  if (adventurer.has('boots') && !bySea) leagues = Math.max(1, leagues - 7);
  const speed = bySea ? LEAGUES_A_DAY_AT_SEA * (adventurer.has('albatross') ? 1.4 : adventurer.has('albatross_cursed') ? 0.8 : 1) : LEAGUES_A_DAY * adventurer.speed;
  const days = Math.max(1, Math.round(cost / speed));
  const fare = bySea ? fareFor(leagues) : 0;
  // Nobody is ever stranded: if you can't pay, there's always a deck to scrub.
  const working = !adventurer.canAfford(fare);
  return { from, to, path, cost, leagues: Math.round(leagues), days: working ? days + 2 : days, bySea, fare: working ? 0 : fare, working };
}

/** The town or dungeon you're in, or outside. */
export const placeNow = () => journey.towns[journey.at] || journey.dungeons[journey.at];

/** Towns you could reach today, with how hard each would be. For errands and such. */
export function townsInReach() {
  const from = placeNow();
  const { adventurer } = journey;
  const overland = overlandFrom(from);
  const voyage = from.harbour ? voyageFrom(from) : null;
  return Object.values(journey.towns).filter(town => town !== from).map(town => {
    const land = overland.costTo(town);
    const sea = voyage && town.harbour ? voyage.costTo(town) : Infinity;
    return { town, land: land <= adventurer.range ? land : Infinity, sea, cost: Math.min(land <= adventurer.range ? land : Infinity, sea) };
  }).filter(entry => entry.cost < Infinity).sort((a, b) => a.cost - b.cost);
}

/** A journey under way. Ask it to go on, and it tells you what stopped you. */
export class Leg {
  constructor(way) {
    Object.assign(this, way);
    this.total = lengthOf(this.path);
    this.pace = this.days / this.total;
    this.gone = 0;
    this.daysGone = 0;
    this.clock = 0;
    this.stopped = 0; // happenings so far
    this.bounty = bountyOn(this.from.name, this.to.name) || null;
    this.bountyAt = this.bounty ? this.total * luck.float(0.3, 0.75) : Infinity;
    if (this.fare) journey.adventurer.pay(this.fare);
    if (this.from.population) this.from.visited = journey.day;
    journey.tally.leagues = (journey.tally.leagues || 0) + this.leagues;
  }

  get left() { return Math.max(1, Math.round(this.leagues * (1 - this.gone / this.total))); }

  get spot() { return along(this.path, this.gone); }

  get biome() {
    const [x, y] = this.spot;
    const biome = world.biomeAt(x, y);
    if (this.bySea) return biome === 'ocean' ? 'ocean' : 'ocean_border';
    return biome === 'ocean' || biome === 'ocean_border' ? 'coast' : biome;
  }

  get scene() { return BIOMES[this.biome].scene; }

  /** Cover ground until something happens. */
  goOn() {
    const { adventurer } = journey;
    const start = this.gone;
    const watchful = (adventurer.travelsWith('strix') ? 0.66 : 1);
    // Word gets about when somebody's worth robbing.
    const tempting = 1 + Math.min(0.5, adventurer.worth / 60000);
    const risky = journey.errands.some(errand => errand.risk && errand.to === this.to.name) ? 1.4 : 1;
    const weary = 1 / (1 + this.stopped * 0.7); // so one trip doesn't have everything in it
    while (this.gone < this.total) {
      this.gone = Math.min(this.total, this.gone + STRIDE);
      this.clock += this.pace * STRIDE;
      while (this.clock >= 1 && this.daysGone < this.days) { this.clock -= 1; this.wait(1); }
      if (this.gone >= this.bountyAt) {
        this.bountyAt = Infinity;
        this.stopped += 1;
        return { kind: 'foe', start, foe: meet(this.bounty.foe, luck, { stronger: 2 }), bounty: this.bounty };
      }
      if (this.gone >= this.total - STRIDE * 2) continue; // you can see the gates
      if (luck.chance(FOE_CHANCE * watchful * tempting * risky * weary)) {
        const foe = this.pickFoe();
        if (foe) { this.stopped += 1; return { kind: 'foe', start, foe }; }
      }
      if (luck.chance(HAPPENING_CHANCE * weary)) {
        const scene = happen(this);
        if (scene) { this.stopped += 1; return { kind: 'happening', start, scene }; }
      }
    }
    while (this.daysGone < this.days) this.wait(1);
    if (adventurer.practise('survival', Math.min(6, this.days))) tell(`Your survival is now ${adventurer.skills.survival}.`, 'good');
    return { kind: 'arrived', start };
  }

  pickFoe() {
    const { adventurer } = journey;
    const table = { ...BIOMES[this.biome].monsters };
    if (table.bandit) table.bandit *= 1 + Math.min(2, adventurer.worth / 15000);
    if (!adventurer.has('sheeps_clothing') && journey.day > 12 && ['grassland', 'shrubland', 'temperate_desert', 'tundra'].includes(this.biome)) table.sheep = 1.2;
    if (journey.day < 10) for (const key of ['ogre', 'troll', 'marsh_ghoul', 'sea_serpent', 'reaper', 'yeti', 'gryphon']) if (table[key]) table[key] *= 0.25;
    const key = luck.weighted(table);
    if (adventurer.has('sheeps_clothing') && FOES[key].kind === 'beast' && luck.chance(0.6)) return null;
    return meet(key, luck);
  }

  /** Time lost on the way, which doesn't bring you any closer. */
  wait(n) {
    passDays(n);
    this.daysGone += n;
  }

  delay(n) { passDays(n); }

  /** A short cut. @returns {number} how many days it saves */
  skip(share) {
    const saved = Math.round((this.days - this.daysGone) * share);
    this.gone = Math.min(this.total - 1, this.gone + (this.total - this.gone) * share);
    this.days -= saved;
    return saved;
  }
}

export function describeWay(way) {
  const time = way.days === 1 ? 'a day' : `${way.days} days`;
  if (!way.bySea) return `${way.leagues} leagues, ${time} on the road`;
  return `${way.leagues} leagues by sea, ${time}, ${way.working ? 'working your passage' : `${way.fare} ${MONEY} for the passage`}`;
}
