import { Interface } from './interface.js';
import { h } from '../utilities/dom.js';
import { icon } from './icons.js';
import { sound } from '../utilities/sound.js';
import { journey, luck } from '../state/state.js';
import { savedJourneys } from '../state/saves.js';
import { FOES } from '../concepts/foes.js';
import { plural } from '../utilities/words.js';

const FAREWELLS = [
  'It\'s quite quick, in the end. You had been meaning to write to your aunt.',
  'You think of several things you should have done, and most of them are "run".',
  'There isn\'t a light. There\'s a sort of smell of toast.',
  'Your whole life passes before your eyes. It\'s mostly counting.'
];

/** "You have died!" */
export class TheEnd extends Interface {
  /** @param where e.g. "42 leagues from Abies" */
  constructor(foe, where) {
    super();
    this.foe = foe;
    this.where = where;
    this.scene = 'battlefield';
    this.dark = true;
  }

  get kind() { return 'the-end'; }

  build() {
    const element = super.build();
    const { adventurer, day, mode } = journey;
    const by = FOES[this.foe.key].name;
    this.epitaph = `Killed by ${by}, ${this.where}.`;
    this.head('You have died!');
    this.say(luck.sample(FAREWELLS));
    this.ask(null);
    this.picture(h('div.gravestone', {}, h('b', {}, adventurer.name), h('span', {}, `Day ${day}`), h('p', {}, this.epitaph),
      adventurer.goods.rubies > 0 && h('small', {}, icon('rubies'), plural(adventurer.goods.rubies, 'ruby', 'rubies'))));
    if (mode === 'hardcore') {
      this.sayMore('Your journey has ended.');
      this.offer([{ label: 'Rest in peace', run: () => this.finish() }]);
    } else {
      this.offer([
        { label: `Wake up in ${savedJourneys().find(saved => saved.id === journey.id)?.at || 'bed'}`, note: 'You\'ll have whatever you had when you left.', run: () => this.finish('wake') },
        { label: 'Stay dead for now', run: () => this.finish('title') }
      ]);
    }
    return element;
  }

  opened() { super.opened(); sound.music('defeat'); }
}
