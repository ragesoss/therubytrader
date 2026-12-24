import { journey, luck } from '../../state/state.js';
import { BIOMES } from '../biome.js';
import { MAP_SIZE } from '../../utilities/island.js';
import { inWords } from '../../utilities/words.js';

// Somewhere on the isle is a gate. A hundred rubies opens it.

export const RUBIES_NEEDED = 100;

/** Far enough from home that nobody there has quite heard of it. */
export function chooseGate(towns, random, reachable) {
  const home = towns.Flossvale;
  const far = Object.values(towns).filter(town => town !== home && reachable(town));
  const further = far.filter(town => Math.hypot(town.x - home.x, town.y - home.y) > 900);
  return random.sample(further.length > 5 ? further : far).name;
}

// ---- What people say about it ----

const FITS = {
  biome: (town, value) => town.biome === value,
  half: (town, value) => ({
    north: town.y < MAP_SIZE / 2, south: town.y >= MAP_SIZE / 2, west: town.x < MAP_SIZE / 2, east: town.x >= MAP_SIZE / 2
  }[value]),
  size: (town, value) => town.size[2].replace('metropolis', 'city') === value,
  harbour: (town, value) => town.harbour === value,
  letters: (town, value) => town.name.length === value,
  initial: (town, value) => (town.name[0] < 'M') === (value === 'early')
};

const TELL = {
  biome: value => [
    `An old pilgrim draws you the gate in the dust. Behind it, quite clearly, is ${BIOMES[value].place}.`,
    `There's a skipping rhyme the children know: "One for the road and a hundred to go, up from ${BIOMES[value].place}, ho, ho, ho."`
  ],
  half: value => [
    `"My uncle went looking for the gate," someone says. "Went ${value}. We had one letter, and then we didn't need letters."`,
    `A drunk explains that immortality is in the ${value}. When pressed, he points ${value}, and falls over.`
  ],
  size: value => ({
    village: ['"It\'s no city, the place with the gate," says a carter. "You\'d know everyone\'s name by supper."'],
    town: ['"The gate? It\'s in a proper town," says a carter. "Not a village, not a city. There\'s a square."'],
    city: ['"You could live your whole life in that city and never know the gate was there," says a carter. "Most do."']
  }[value]),
  harbour: value => (value
    ? ['"She said you could smell salt water from the gate," a widow tells you. "She sent me a shell."']
    : ['"He\'d never seen the sea in his life," a widow tells you, "and he wrote from the very gate to say he still hadn\'t."']),
  letters: value => [
    `Somebody has carved "THE GATE IS AT" into the table, followed by ${inWords(value)} letters, very carefully scratched out.`
  ],
  initial: value => [value === 'early'
    ? 'The schoolteacher has a theory that the gate-town\'s name comes from the front half of the alphabet: before M, at any rate.'
    : 'The schoolteacher has a theory that the gate-town\'s name comes from the back half of the alphabet: M, or after.']
};

function factsAbout(town) {
  return [
    ['biome', town.biome],
    ['half', town.y < MAP_SIZE / 2 ? 'north' : 'south'],
    ['half', town.x < MAP_SIZE / 2 ? 'west' : 'east'],
    ['size', town.size[2].replace('metropolis', 'city')],
    ['harbour', town.harbour],
    ['letters', town.name.length],
    ['initial', town.name[0] < 'M' ? 'early' : 'late']
  ];
}

export const suspects = () => Object.values(journey.towns).filter(town =>
  !journey.ruledOut.includes(town.name) && journey.clues.every(({ type, value }) => FITS[type](town, value)));

export const gateFound = () => journey.gateFound;

/** A fresh clue that narrows things down, or null if there's nothing left to say. */
export function nextClue() {
  if (journey.gateFound) return null;
  const before = suspects();
  if (before.length <= 1) return null;
  const gate = journey.towns[journey.gate];
  const useful = factsAbout(gate)
    .filter(([type, value]) => !journey.clues.some(clue => clue.type === type && clue.value === value))
    .filter(([type, value]) => before.some(town => !FITS[type](town, value)));
  if (!useful.length) return null;
  const [type, value] = luck.sample(useful);
  const text = luck.sample(TELL[type](value));
  journey.clues.push({ type, value, text, day: journey.day });
  return { text, left: suspects().length };
}

/** Coming to a town and finding no gate there is a sort of clue, too. */
export function lookAround(town) {
  if (town.name === journey.gate) return;
  if (!journey.ruledOut.includes(town.name)) journey.ruledOut.push(town.name);
}

export const describeClue = ({ type, value }) => ({
  biome: () => `It's a ${BIOMES[value].adjective} place.`,
  half: () => `It's in the ${value}.`,
  size: () => `It's a ${value}.`,
  harbour: () => (value ? 'It\'s near the sea.' : 'It\'s nowhere near the sea.'),
  letters: () => `Its name has ${inWords(value)} letters.`,
  initial: () => (value === 'early' ? 'Its name begins with a letter before M.' : 'Its name begins with M, or a later letter.')
}[type]());
