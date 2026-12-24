import { journey, luck } from '../state/state.js';
import { BIOMES } from './biome.js';
import { DUNGEON_NAMES } from './namesakes.js';
import { FOES, meet } from './foes.js';

// Who lives where, from the front door down.
const LODGERS = {
  Desmodus: { zombie: 3, vampire_bat: 5, reaper: 2, marsh_ghoul: 2, giant_rat: 2 },
  Myotis: { skeleton: 4, dark_adept: 3, ghost: 2, wraith: 2, vampire_bat: 2 },
  Centurio: { skeleton: 6, giant_scorpion: 2, reaper: 3, gargoyle: 2 },
  Eidolon: { ghost: 4, giant_spider: 3, wraith: 2, skeleton: 2 },
  Furipterus: { gargoyle: 3, giant_spider: 3, troll: 2, goblin: 3, ogre: 2 },
  Ectophylla: { wolf: 3, yeti: 3, wraith: 2, ogre: 2, bear: 2 },
  Macroderma: { goblin: 3, orc: 4, orc_warlord: 2, ogre: 3, troll: 2 },
  Vampyrum: { vampire_bat: 4, saurian_mystic: 3, giant_spider: 3, naga: 3, lizardman: 3 },
  Antrozous: { scarab: 5, giant_scorpion: 4, skeleton: 3, jinn: 1 }
};

const REFILLS_AFTER = 50; // days

export class Dungeon {
  constructor(fields) {
    Object.assign(this, { known: false, levels: [], cleared: null, times: 0 }, fields);
  }

  static revive(data) { return Object.assign(Object.create(Dungeon.prototype), data); }

  get about() { return DUNGEON_NAMES[this.name].about; }

  get description() { return `the dungeon of ${this.name}, in ${BIOMES[this.biome].place}`; }

  /** Still-occupied levels, nearest the door first. */
  get occupied() { return this.levels.filter(level => !level.done); }

  get bossSlain() { return this.times > 0; }

  /** Fill it, or fill it again once word gets round that there's room. */
  settle() {
    const stale = this.cleared !== null && journey.day - this.cleared > REFILLS_AFTER;
    if (this.levels.length && !stale) return;
    const depth = luck.between(4, 6);
    this.cleared = null;
    this.levels = Array.from({ length: depth }, (_, i) => {
      const deepest = i === depth - 1;
      const key = deepest ? this.boss : luck.weighted(LODGERS[this.name]);
      return { foe: key, done: false, chest: deepest ? this.hoard() : chestAt(i + 1), feature: deepest ? null : luck.weighted({ none: 5, locked: 2, spring: 1.2, trap: 2 }) };
    });
  }

  hoard() {
    const again = this.times > 0;
    return {
      copper: luck.between(150, 500), rubies: again ? luck.between(2, 4) : luck.between(6, 11),
      silver: luck.between(3, 9), relics: luck.between(1, 3)
    };
  }

  foeAt(level) {
    const { foe } = this.levels[level];
    return meet(foe, luck, { stronger: FOES[foe].boss ? 0 : level });
  }
}

function chestAt(level) {
  const chest = { copper: luck.between(8, 26) * level };
  if (luck.chance(0.35 + 0.08 * level)) chest.silver = luck.between(1, 1 + Math.ceil(level / 2));
  if (luck.chance(0.16 + 0.05 * level)) chest.relics = 1;
  if (luck.chance(0.07 * level)) chest.rubies = 1;
  return chest;
}

/** What's behind a locked door, for those with something to open it. */
export const lockedChest = level => ({ rubies: luck.between(1, 2), silver: luck.between(1, 2 + level) });
