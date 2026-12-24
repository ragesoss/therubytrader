import { theWindow } from './interface.js';
import { h } from '../utilities/dom.js';
import { sound } from '../utilities/sound.js';
import { journey } from '../state/state.js';
import { settings, changeSettings } from '../state/saves.js';

const REPO = 'https://github.com/ragesoss/therubytrader';
const link = (href, ...words) => h('a', { href, target: '_blank', rel: 'noopener' }, ...words);

function credits() {
  const thanks = {
    Pictures: ['Kathrin Polikeit, Emilien Rotival, Phil Barber, Chris Wilson, Christian Sirviö, Dan Gerhards, Bora Orcal, Jason Frailey, Justin Nichols, Marcus Rosén, Scavenger, ZygoUgo, doofus-01 and many more, all for ', link('https://www.wesnoth.org', 'The Battle for Wesnoth')],
    Music: ['Aleksi Aubry-Carlson, Mattias Westlund, Timothy Pinkham, Doug Kaufman and Ryan Reilly, for Wesnoth too'],
    Sounds: ['Corey Woodworth, Lari Nieminen, Leonardo Magno Sampaio, J.W. Bjerk and Adam Rinsky, likewise'],
    'Town plans': ['made with ', link('https://watabou.itch.io/medieval-fantasy-city-generator', 'Watabou’s Medieval Fantasy City Generator')],
    'The first isle': ['raised with ', link('https://www.redblobgames.com/maps/mapgen2/', 'Red Blob Games’ map generator'), ', which taught this game to raise the others'],
    Letters: ['Grenze Gotisch by Omnibus-Type; Alegreya and Alegreya Sans by Juan Pablo del Peral']
  };
  return h('div.credits', {},
    h('p', {}, 'The Ruby Trader was a first video game, written in Ruby with Gosu in 2019 and inspired by Space Trader. This is it grown up. ', link(REPO, 'The source'), ' is there to read.'),
    h('details', {}, h('summary', {}, 'Who made the pictures and the music'),
      h('dl', {}, Object.entries(thanks).map(([what, who]) => [h('dt', {}, what), h('dd', {}, ...who)])),
      h('p', {}, 'The Wesnoth work is shared under the GNU GPL and Creative Commons BY-SA 4.0. ', link(`${REPO}/blob/master/CREDITS.md`, 'Every picture, and every licence'), '.')));
}

/** Settings, how to play, and the way out. */
export class Menu {
  constructor() { this.finished = new Promise(resolve => { this.finish = resolve; }); }

  get kind() { return 'menu'; }

  build() {
    const slider = (name, label) => h('label.setting', {}, label, h('input', {
      type: 'range', min: 0, max: 1, step: 0.05, value: settings[name],
      oninput: event => { changeSettings({ [name]: Number(event.target.value), muted: false }); sound.adjust(); theWindow.hud.drawSound(); },
      onchange: () => { if (name === 'sound') sound.play('coins'); }
    }));
    const check = (name, label, after) => {
      const input = h('input', { type: 'checkbox', onchange: () => { changeSettings({ [name]: input.checked }); after?.(); } });
      input.checked = settings[name];
      return h('label.setting', {}, input, label);
    };
    return h('section.sheet.paper.menu', { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Menu', tabindex: -1 },
      h('button.close', { type: 'button', 'aria-label': 'Close', onclick: () => this.back() }, '×'),
      h('h2', {}, 'How to play'),
      h('ul.how-to', {}, [
        'Buy things where they\'re cheap, and sell them where they aren\'t. Mind how much you can carry.',
        'Save up for rubies. A hundred of them will open the gate, once you\'ve found out where it is. Ask people.',
        'You\'ll meet things on the road. Fight, run, or try to be clever about it. Resting at an inn gets your life back.',
        'Skills improve with use, and there are people who\'ll teach you, or come along and be good at things for you.',
        'The journal keeps every price you\'ve seen or heard, and everything you\'ve promised to do.'
      ].map(line => h('li', {}, line))),
      h('table.keys', {}, h('tbody', {}, [
        ['↑ ↓ or W S', 'choose'], ['Enter or Space', 'do it'], ['Esc', 'back'], ['← → in the market', 'buy or sell'], ['1 2 3 in the market', 'one, ten, or as many as you can'], ['← → on the map', 'road or sea'], ['+ − 0 on the map', 'closer, further, home'], ['J, L', 'journal, prices'], ['M', 'sound']
      ].map(([keys, does]) => h('tr', {}, h('th', { scope: 'row' }, keys), h('td', {}, does))))),
      h('h2', {}, 'Settings'),
      h('div.settings', {}, slider('music', 'Music'), slider('sound', 'Sounds'),
        check('muted', 'No sound at all', () => { sound.adjust(); theWindow.hud.drawSound(); }),
        check('brisk', 'Get on with it (faster travel and fights)'), check('hints', 'Hints')),
      journey && [
        h('p.saved', {}, journey.mode === 'hardcore' ? 'Your journey is saved whenever you come to a town, or leave one.' : 'Your journey is saved whenever you come to a town, or leave one. If you die, you\'ll wake up in the last one.'),
        h('button.small-button', { type: 'button', onclick: () => location.reload() }, 'Back to the title')
      ],
      credits());
  }

  opened() {}

  focus() { this.element.focus({ preventScroll: true }); }

  back() { this.finish(); }

  key(event) { if (event.key === 'Escape') { this.back(); return true; } return false; }
}

export class Confirm {
  constructor(question, yes, no) {
    Object.assign(this, { question, yes, no });
    this.finished = new Promise(resolve => { this.finish = resolve; });
  }

  get kind() { return 'confirm'; }

  build() {
    return h('section.sheet.paper.confirm', { role: 'alertdialog', 'aria-modal': 'true', 'aria-label': this.question }, h('p', {}, this.question),
      h('div.answers', {}, h('button.small-button', { type: 'button', onclick: () => this.finish(true) }, this.yes), h('button.small-button.no', { type: 'button', onclick: () => this.finish(false) }, this.no)));
  }

  focus() { this.element.querySelector('.no').focus(); }

  back() { this.finish(false); }

  key(event) { if (event.key === 'Escape') { this.back(); return true; } return false; }
}
