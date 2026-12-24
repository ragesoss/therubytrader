import { journey, luck, tell } from '../state/state.js';
import { FOES, isBoss } from '../concepts/foes.js';
import { lockedChest } from '../concepts/dungeon.js';
import { MONEY, count } from '../concepts/goods.js';
import { Fight } from './encounter_actions.js';
import { nextClue, describeClue } from '../concepts/quests/ascend.js';
import { roomFor } from './market_actions.js';
import { clamp } from '../utilities/noise.js';
import { commaList, tallied } from '../utilities/words.js';

/** One trip down a dungeon. You can stop, turn round and leave between levels. */
export class Delve {
  constructor(dungeon) {
    this.dungeon = dungeon;
    dungeon.known = true;
    dungeon.settle();
    this.haul = {};
  }

  /** The first level with something still on it, counting from 0. */
  get level() { return this.dungeon.levels.findIndex(level => !level.done); }

  get cleared() { return this.level < 0; }

  get monsters() { return this.dungeon.occupied.map(level => FOES[level.foe].name); }

  get monstersList() { return commaList(tallied(this.monsters)); }

  /** Go down a level, and see who's there. */
  descend() {
    const { level, dungeon } = this;
    const said = [];
    if (dungeon.levels[level].feature === 'trap') {
      dungeon.levels[level].feature = null;
      if (luck.chance(clamp(0.7 - 0.08 * journey.adventurer.skill('stealth'), 0.1, 0.7))) {
        const loss = Math.min(journey.adventurer.life - 1, luck.between(2, 3 + level));
        journey.adventurer.hurt(loss);
        said.push(`A stair tips under your foot, and you arrive at the bottom before you'd meant to. You lose ${loss} life.`);
      } else {
        said.push('One of the stairs is a little too clean. You step over it.');
      }
    }
    const foe = dungeon.foeAt(level);
    const fight = new Fight(foe, { boss: isBoss(foe.key) });
    return { fight, said };
  }

  /** After a win: whatever it was sitting on is yours. */
  plunder() {
    const { adventurer } = journey;
    const { level, dungeon } = this;
    const here = dungeon.levels[level];
    here.done = true;
    const said = [];
    const chest = { ...here.chest };
    if (adventurer.travelsWith('meles')) {
      chest.copper = (chest.copper || 0) + luck.between(10, 30) * (level + 1);
      if (luck.chance(0.35)) chest.silver = (chest.silver || 0) + 1;
    }
    const found = this.pocket(chest);
    if (isBoss(here.foe)) said.push(`Behind ${FOES[here.foe].the} is the hoard: ${found}.`);
    else if (found) said.push(`There's a chest here, with ${found} in it.`);
    if (here.feature === 'locked') {
      if (adventurer.has('skeleton_key')) said.push(`There's a locked door. You point the finger at it, and it opens. Inside: ${this.pocket(lockedChest(level))}.`);
      else said.push('There\'s a door here, too, with a very good lock on it. You\'d need a very good key.');
    }
    if (here.feature === 'spring') {
      const healed = adventurer.heal(10);
      said.push(healed ? `A spring runs out of the wall, clear and cold. You drink, and get back ${healed} life.` : 'A spring runs out of the wall, clear and cold.');
    }
    if (this.cleared) {
      dungeon.cleared = journey.day;
      dungeon.times += 1;
      journey.tally.dungeons = (journey.tally.dungeons || 0) + 1;
      if (nextClue()) said.push(`Somebody has scratched something about the gate into the wall at the very bottom. "${describeClue(journey.clues.at(-1))}"`);
    }
    return said;
  }

  pocket(chest) {
    const { adventurer } = journey;
    const found = [];
    for (const [thing, n] of Object.entries(chest)) {
      if (!n) continue;
      if (thing === 'copper') { adventurer.getPaid(n); found.push(`${n} ${MONEY}`); } else {
        const kept = Math.min(n, roomFor(thing));
        if (kept < n) tell(`You had to leave ${count(thing, n - kept)} behind.`, 'bad');
        if (!kept) continue;
        adventurer.stow(thing, kept);
        found.push(count(thing, kept));
      }
      this.haul[thing] = (this.haul[thing] || 0) + n;
    }
    return commaList(found);
  }
}
