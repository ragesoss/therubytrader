import { Interface, theWindow } from './interface.js';
import { h, rich } from '../utilities/dom.js';
import { icon } from './icons.js';
import { sound } from '../utilities/sound.js';
import { journey } from '../state/state.js';
import { save } from '../state/saves.js';
import { BIOMES } from '../concepts/biome.js';
import { describe, takeOn, carried } from '../concepts/errands.js';
import { townsInReach } from '../actions/travel_actions.js';
import { waysTo } from '../actions/travel_actions.js';
import { days } from '../utilities/words.js';

const MOST = 5; // errands at once

const HEADINGS = { parcel: 'To be delivered', passenger: 'Passenger', strongbox: 'In confidence', procure: 'Wanted', bounty: 'Reward' };

export class NoticeBoard extends Interface {
  constructor(town) {
    super();
    this.town = town;
    this.scene = BIOMES[town.biome].scene;
    this.dark = true;
  }

  get kind() { return 'notice-board'; }

  build() {
    const element = super.build();
    this.head(`There are notices up in ${this.town.name}.`);
    this.say('Take one down, and you\'ve said you\'ll do it.');
    this.ask(null);
    this.picture();
    this.setOptions();
    return element;
  }

  setOptions() {
    const { adventurer } = journey;
    this.near ||= new Set(townsInReach().map(entry => entry.town.name));
    const { errands } = this.town.board;
    this.offer([
      ...errands.map(errand => {
        const ways = this.near.has(errand.to) ? waysTo(journey.towns[errand.to]) : {};
        const soonest = Math.min(ways.land?.days ?? Infinity, ways.sea?.days ?? Infinity);
        const text = h('span.notice-text', {}, h('b', {}, HEADINGS[errand.type]), rich(describe(errand)), soonest < Infinity && h('i', {}, `${days(soonest)} from here. Today is day ${journey.day}.`));
        let unable = null;
        if (journey.errands.length >= MOST) unable = 'You have enough to be getting on with.';
        else if (errand.weight > adventurer.spareCapacity - carried()) unable = 'You couldn\'t carry it.';
        return { icon: errand.type === 'bounty' ? icon('swordfighting') : errand.type === 'strongbox' ? icon('rubies') : errand.type === 'procure' ? icon(errand.good) : icon('scroll'), label: text, unable, sound: 'note', run: () => this.take(errand) };
      }),
      { label: 'Leave', run: () => this.back() }
    ]);
    this.list.classList.add('notices');
  }

  take(errand) {
    takeOn(this.town, errand);
    sound.play('note');
    this.say({ text: `You take the notice down. ${describe(errand)}`, kind: 'good' });
    theWindow.hud.update();
    save();
    if (!this.town.board.errands.length) { this.finish({ go: 'town' }); return; }
    this.setOptions();
    this.focus();
  }

  back() { this.finish({ go: 'town' }); }
}
