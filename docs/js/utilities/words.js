/** "a, b and c" */
export function commaList(items) {
  if (items.length < 2) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

export const capitalize = text => text.charAt(0).toUpperCase() + text.slice(1);

export const plural = (n, one, many = `${one}s`) => `${number(n)} ${n === 1 ? one : many}`;

export const days = n => plural(n, 'day');

/** 12345 -> "12,345" */
export const number = n => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');

const SMALL = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const inWords = n => SMALL[n] || number(n);

const ODD_PLURALS = { wolf: 'wolves', sheep: 'sheep', boar: 'boar', lizardman: 'lizardmen', jinn: 'jinn', yeti: 'yeti', cuttlefish: 'cuttlefish' };

/** "a giant spider" -> "giant spiders", "a sergeant of the watch" -> "sergeants of the watch" */
const several = thing => thing.replace(/^an? /, '').replace(/(\S+)( of .+)?$/, (all, last, rest = '') => (ODD_PLURALS[last] || `${last}s`) + rest);

/** "an ogre", "an ogre", "a wolf" -> "two ogres", "a wolf" */
export function tallied(things) {
  const counts = new Map();
  for (const thing of things) counts.set(thing, (counts.get(thing) || 0) + 1);
  return [...counts].map(([thing, n]) => (n === 1 ? thing : `${inWords(n)} ${several(thing)}`));
}

export const percent = p => `${Math.round(p * 100)}%`;

/** Compass bearing from one place to another, on a map with north at the top. */
export function bearing(from, to) {
  const names = ['east', 'southeast', 'south', 'southwest', 'west', 'northwest', 'north', 'northeast'];
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  // Compare slopes rather than call atan2, so every browser agrees.
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ay < ax * 0.4142) return dx > 0 ? names[0] : names[4];
  if (ax < ay * 0.4142) return dy > 0 ? names[2] : names[6];
  if (dx > 0) return dy > 0 ? names[1] : names[7];
  return dy > 0 ? names[3] : names[5];
}
