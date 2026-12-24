import { Interface, portrait } from './interface.js';
import { h } from '../utilities/dom.js';
import { icon } from './icons.js';
import { hall, graveyard } from '../state/saves.js';
import { plural } from '../utilities/words.js';

/** Who got there, and who didn't. */
export class Hall extends Interface {
  get kind() { return 'hall'; }

  build() {
    const immortals = hall();
    const graves = graveyard();
    return h('section.sheet.paper.hall', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Those who went before', tabindex: -1 },
      h('button.close', { type: 'button', 'aria-label': 'Close', onclick: () => this.back() }, '×'),
      h('h2', {}, 'The immortals'),
      immortals.length ? h('ol.immortals', {}, immortals.map(entry => h('li', {},
        portrait(entry.look), h('b', {}, entry.name), h('span', {}, `ascended on day ${entry.day}, from ${entry.gate}`, entry.mode === 'hardcore' ? h('em', {}, ' (hardcore)') : ''), h('small', {}, entry.isle))))
        : h('p', {}, 'Nobody yet.'),
      graves.length > 0 && [h('h2', {}, 'The others'), h('ol.graves', {}, graves.map(entry => h('li', {},
        h('b', {}, entry.name), h('span', {}, `Day ${entry.day}. ${entry.epitaph}`), entry.rubies > 0 && h('small', {}, icon('rubies'), plural(entry.rubies, 'ruby', 'rubies')))))]);
  }

  get buttons() { return []; }

  opened() {}

  resized() {}

  focus() { this.element.focus({ preventScroll: true }); }

  back() { this.finish(); }

  key(event) { if (event.key === 'Escape') { this.back(); return true; } return false; }
}
