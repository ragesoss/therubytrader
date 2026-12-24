import { journey, setJourney, luck, tell } from './state.js';
import { Adventurer } from '../concepts/adventurer.js';
import { Town } from '../concepts/town.js';

// Journeys are kept by name, as they always were: therubytrader/journey/<id>.
// If the browser won't let us keep anything (private windows, a full disk), the
// game still plays, and remembers for as long as the page is open.

const PREFIX = 'therubytrader/';
const memory = new Map();

const storage = {
  get(key) {
    if (memory.has(key)) return memory.get(key);
    try { return localStorage.getItem(PREFIX + key); } catch { return null; }
  },
  set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, value);
      memory.delete(key);
      return true;
    } catch { memory.set(key, value); return false; }
  },
  remove(key) {
    memory.delete(key);
    try { localStorage.removeItem(PREFIX + key); } catch { /* then it was never there */ }
  },
  keys() {
    const keys = new Set(memory.keys());
    try {
      for (let i = 0; i < localStorage.length; i++) {
        if (localStorage.key(i).startsWith(PREFIX)) keys.add(localStorage.key(i).slice(PREFIX.length));
      }
    } catch { /* only what we remember, then */ }
    return [...keys];
  }
};

const read = (key, otherwise) => {
  try { return JSON.parse(storage.get(key)) ?? otherwise; } catch { return otherwise; }
};

export const VERSION = 1;

let warned = false;

export function save() {
  if (!journey || journey.over) return true;
  journey.rng = luck.state.slice();
  journey.savedAt = Date.now();
  const kept = storage.set(`journey/${journey.id}`, JSON.stringify(journey));
  if (!kept && !warned) tell('Your browser won\'t let the game save anything. You can play on, but only until you close this page.', 'bad');
  warned = !kept;
  return kept;
}

/** What's on the shelf, most recent first, without waking any of it up. */
export function savedJourneys() {
  return storage.keys().filter(key => key.startsWith('journey/'))
    .map(key => read(key, null))
    .filter(data => data && data.version === VERSION)
    .map(data => ({
      id: data.id, name: data.adventurer.name, look: data.adventurer.look, mode: data.mode, isle: data.isle,
      day: data.day, at: data.at, rubies: data.adventurer.goods.rubies, money: data.adventurer.money, savedAt: data.savedAt
    }))
    .sort((a, b) => b.savedAt - a.savedAt);
}

export function load(id) {
  const data = read(`journey/${id}`, null);
  if (!data) return null;
  data.adventurer = Adventurer.revive(data.adventurer);
  for (const [name, town] of Object.entries(data.towns)) data.towns[name] = Town.revive(town);
  setJourney(data);
  return data;
}

export const forget = id => storage.remove(`journey/${id}`);

// ---- the hall and the graveyard ----

export const hall = () => read('hall', []);
export const graveyard = () => read('graveyard', []);

export function enterHall(entry) {
  const entries = [...hall(), entry].sort((a, b) => a.day - b.day).slice(0, 50);
  storage.set('hall', JSON.stringify(entries));
  return entries.indexOf(entry);
}

export function bury(entry) {
  storage.set('graveyard', JSON.stringify([entry, ...graveyard()].slice(0, 50)));
}

// ---- settings ----

const DEFAULTS = { music: 0.5, sound: 0.7, muted: false, hints: true, brisk: false };
export const settings = { ...DEFAULTS, ...read('settings', {}) };

export function changeSettings(changes) {
  Object.assign(settings, changes);
  storage.set('settings', JSON.stringify(settings));
}
