import { Interface, theWindow } from './interface.js';
import { h, swap } from '../utilities/dom.js';
import { icon } from './icons.js';
import { sound } from '../utilities/sound.js';
import { savedJourneys, forget, hall, graveyard } from '../state/saves.js';
import { plural } from '../utilities/words.js';

const SHELF = 3; // how many saved games to show before asking

export class Start extends Interface {
  /** @param trouble what went wrong the last time you tried to get in, if something did */
  constructor(trouble = null) {
    super();
    this.trouble = trouble;
  }

  get kind() { return 'start'; }

  get scene() { return 'title'; }

  get hud() { return false; }

  build() {
    const element = super.build();
    swap(this.heading, h('span.the', {}, 'The'), h('span.ruby', {}, 'Ruby'), ' ', h('span.trader', {}, 'Trader'), icon('rubies'));
    this.say(this.trouble && { text: this.trouble, kind: 'bad' }, 'Welcome to The Ruby Trader! Choose your fate:');
    this.ask(null);
    this.picture();
    this.setOptions();
    this.words.append(h('p.small', {}, h('a', { href: 'https://github.com/ragesoss/therubytrader' }, 'Source and credits')));
    return element;
  }

  opened() {
    super.opened();
    sound.music('title');
  }

  setOptions(all = false) {
    const saved = savedJourneys();
    const shelf = all ? saved : saved.slice(0, SHELF);
    this.offer([
      ...shelf.map(save => ({
        key: save.id, label: `Load Saved Game — "${save.name}"`,
        note: `Day ${save.day}, in ${save.at}. ${plural(save.rubies, 'ruby', 'rubies')}${save.mode === 'hardcore' ? ', hardcore' : ''}.`,
        run: () => this.finish({ load: save.id }),
        aside: h('button.aside', { type: 'button', title: 'Throw this one away', 'aria-label': `Throw away the saved game "${save.name}"`, onclick: () => this.throwAway(save) }, '×')
      })),
      saved.length > shelf.length && { label: `Look for the others (${saved.length - shelf.length})`, run: () => this.setOptions(true) },
      { key: 'normal', label: 'New Game — Normal', note: 'If you die, you wake up in the last town you left.', run: () => this.finish({ mode: 'normal' }) },
      { key: 'hardcore', label: 'New Game — Hardcore', note: 'If you die, you die.', run: () => this.finish({ mode: 'hardcore' }) },
      (hall().length > 0 || graveyard().length > 0) && { label: 'Those who went before', run: async () => { const { Hall } = await import('./hall.js'); await theWindow.over(new Hall()); } },
      { label: 'How to play, and settings', run: async () => { const { Menu } = await import('./menu.js'); await theWindow.over(new Menu()); } }
    ]);
  }

  async throwAway(save) {
    const { Confirm } = await import('./menu.js');
    if (!await theWindow.over(new Confirm(`Throw away the saved game "${save.name}"? It can't be got back.`, 'Throw it away', 'Keep it'))) return;
    forget(save.id);
    this.setOptions();
    this.focus();
  }
}
