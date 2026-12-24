import { portrait } from './interface.js';

// How to stand each picture on the stage. Some were painted to come in from the
// edge of it, and some aren't as tall as a person, however they feel about it.

const from = names => new Set(names.split(/\s+/));

const FLUSH = from(`bird_seller c_bufo c_gulo c_panthera captain dark_adept drowned_captain gargoyle giant_ant giant_cuttlefish giant_spider
  gigas gryphon helvum hermit horrens horse lake_serpent merchant merfolk mudcrawler orc orc_warlord piglet reaper rotundus saurian_mystic
  sea_serpent spectrum troll walking_tree youth you_elyssa you_garak you_haldric`);
const ALOFT = from('black_horse boar crocodile giant_ant giant_scorpion giant_spider glyptodon lizardman saurian_mystic scarab sheep vampire_bat wolf');
const SHORT = from('giant_rat giant_ant crocodile piglet sheep boar glyptodon scarab vampire_bat giant_scorpion giant_spider mudcrawler wolf giant_cuttlefish');

export const figure = name => portrait(name, [FLUSH.has(name) && 'flush', ALOFT.has(name) && 'aloft', SHORT.has(name) && 'short', name.startsWith('you_') && 'you'].filter(Boolean).join(' '));
