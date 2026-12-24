import { Interface, portrait, theWindow } from './interface.js';
import { h } from '../utilities/dom.js';
import { icon } from './icons.js';
import { sound } from '../utilities/sound.js';
import { journey, takeNews } from '../state/state.js';
import { FOES, portraitOf } from '../concepts/foes.js';
import { capitalize, inWords } from '../utilities/words.js';

/**
 * Between levels: what's still down there, and whether you want to meet it.
 * Finishes with 'down', or with 'leave'.
 */
export class InDungeon extends Interface {
  constructor(delve, { said = [], entering = false } = {}) {
    super();
    Object.assign(this, { delve, said, entering });
    this.scene = 'dungeon';
  }

  get kind() { return 'in-dungeon'; }

  build() {
    const element = super.build();
    const { delve } = this;
    const { dungeon } = delve;
    if (delve.cleared) this.head(this.entering ? `You have entered the dungeon of ${dungeon.name}. There's nobody left in it.` : 'You\'ve cleared the dungeon!');
    else if (this.entering) this.head(`You have entered the dungeon of ${dungeon.name}, which has ${delve.monstersList}.`);
    else this.head(`You've made your way to level ${delve.level + 1} of ${dungeon.name}, which still has ${delve.monstersList}.`);
    this.say(...this.said.map(text => ({ text, kind: 'good' })), this.entering && `They named it after ${dungeon.about}.`, ...takeNews());
    this.ask(null);
    this.picture(cutaway(delve));
    this.setOptions();
    return element;
  }

  opened() {
    super.opened();
    sound.music('dungeon');
    if (this.delve.cleared && !this.entering) sound.play('fanfare', { volume: 0.7 });
  }

  setOptions() {
    const { delve } = this;
    const { adventurer } = journey;
    const { kit } = adventurer;
    this.offer([
      !delve.cleared && { key: 'down', label: this.entering ? 'Enter the dungeon' : 'Delve deeper into the dungeon', sound: 'stone', run: () => this.finish('down') },
      !delve.cleared && kit.draught > 0 && adventurer.life < adventurer.maxLife && {
        key: 'draught', icon: icon('draught'), label: 'Drink a healing draught', note: `You have ${kit.draught}. Gives back 12 life.`, sound: 'potion',
        run: () => { kit.draught -= 1; adventurer.heal(12); sound.play('heal', { after: 0.2 }); theWindow.hud.update(); this.setOptions(); this.focus(); }
      },
      { key: 'leave', label: this.entering || delve.cleared ? 'Leave' : 'Flee', run: () => this.finish('leave') }
    ], { keep: true });
  }

  back() { this.select(this.options.length - 1); }
}

/** The whole place in section, from the front door to the bottom. */
function cutaway(delve) {
  const { dungeon, level } = delve;
  return h('ol.cutaway', { 'aria-label': `${capitalize(inWords(dungeon.levels.length))} levels` }, dungeon.levels.map((room, i) => {
    const kind = FOES[room.foe];
    const art = [portraitOf({ key: room.foe, art: kind.art?.[0] })].flat()[0];
    const chamber = h('li.chamber', { class: [room.done && 'done', i === level && 'next', kind.boss && 'deepest'].filter(Boolean).join(' '), vars: { depth: i } },
      h('span.hollow', {}, room.done ? null : portrait(art, 'lurking')),
      h('span.who-is-it', {}, h('small', {}, `Level ${i + 1}`), room.done ? 'Empty' : capitalize(kind.name)));
    return chamber;
  }));
}
