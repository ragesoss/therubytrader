import { Interface } from './interface.js';
import { h } from '../utilities/dom.js';

/** Something to read while the isle is got ready. */
export class Loading extends Interface {
  constructor(text) {
    super();
    this.text = text;
    this.scene = 'voyage';
  }

  get kind() { return 'loading'; }

  get hud() { return false; }

  build() {
    const element = super.build();
    this.heading.hidden = true;
    this.ask(null);
    this.picture();
    this.words.append(h('i.working', { 'aria-hidden': 'true' }));
    this.offer([]);
    this.report(this.text);
    return element;
  }

  report(text) { this.say(text); }

  focus() {}

  key() { return true; }
}
