import { h, rich, swap, add, narrow } from '../utilities/dom.js';
import { sound } from '../utilities/sound.js';
import { theWindow } from './window.js';

let count = 0;
let pressed = null; // the last option clicked on, wherever it was

/** Did the second half of a double-click land on something that wasn't there for the first? */
export const slipped = (event, since) => event.detail > 1 && performance.now() - since < 300;

/**
 * Words and options on the left, a picture on the right. Everything in the
 * game is one of these. An option is { label, run, note?, key?, unable?, lead? }:
 * `unable` is the reason you can't, and `lead` marks the remarkable ones.
 */
export class Interface {
  constructor() {
    this.finished = new Promise(resolve => { this.finish = value => { this.over = true; resolve(value); }; });
    this.options = [];
    this.selected = 0;
    this.id = `interface-${count++}`;
  }

  // ---- what a subclass might say about itself ----

  get kind() { return ''; }

  /** Lay the page out. Subclasses usually call this and then fill it in. */
  build() {
    this.heading = h('h1', { id: `${this.id}-heading` });
    this.telling = h('div.telling', { id: `${this.id}-telling`, 'aria-live': 'polite' });
    this.question = h('p.question');
    this.list = h('ol.options', { role: 'list', 'aria-labelledby': `${this.id}-heading ${this.id}-telling` });
    this.cursor = h('i.cursor', { 'aria-hidden': 'true' });
    this.frame = h('figure.picture');
    this.words = h('div.words', {}, this.heading, this.telling, this.question, h('div.choosing', {}, this.cursor, this.list));
    return h(`section.${this.kind || 'plain'}`, {}, this.words, this.frame);
  }

  head(text) { swap(this.heading, typeof text === 'string' ? rich(text.replace(/\b(an?|the|of|level) /g, '$1\u00a0')) : text); }

  /** Say this, instead of whatever was being said. */
  say(...texts) {
    swap(this.telling, texts.flat().filter(Boolean).map(text => paragraph(text)));
  }

  sayMore(...texts) { add(this.telling, texts.flat().filter(Boolean).map(text => paragraph(text))); }

  ask(text) { swap(this.question, text || null); this.question.hidden = !text; }

  picture(...nodes) { swap(this.frame, nodes); this.frame.hidden = !nodes.flat().filter(Boolean).length; }

  offer(options, { keep = false } = {}) {
    const last = keep ? this.options[this.selected]?.key : null;
    this.options = options.filter(Boolean);
    this.offered = performance.now();
    swap(this.list, this.options.map((option, i) => h('li', {}, this.button(option, i), option.aside)));
    const found = last ? this.options.findIndex(option => option.key === last) : -1;
    this.selected = Math.max(0, found);
    this.select(this.selected, { quietly: true });
  }

  button(option, i) {
    return h('button.option', {
      type: 'button', class: [option.lead && 'lead', option.unable && 'unable'].filter(Boolean).join(' '),
      'aria-disabled': option.unable ? 'true' : null,
      onclick: event => {
        const slip = option.label !== pressed && slipped(event, this.offered);
        pressed = option.label;
        if (slip) return;
        this.select(i, { quietly: true });
        this.choose();
      },
      onpointerenter: event => { if (event.pointerType === 'mouse') this.select(i, { quietly: true }); },
      onfocus: () => this.select(i, { quietly: true })
    }, h('span.label', {}, option.icon, option.label), (option.unable || option.note) && h('span.note', {}, option.unable || option.note));
  }

  // ---- choosing ----

  get buttons() { return [...this.list.querySelectorAll('.option')]; }

  select(i, { quietly = false } = {}) {
    if (!this.options.length) { this.cursor.hidden = true; return; }
    const next = (i + this.options.length) % this.options.length;
    const moved = next !== this.selected;
    this.selected = next;
    const { buttons } = this;
    buttons.forEach((button, n) => button.classList.toggle('selected', n === next));
    this.placeCursor();
    if (!quietly) {
      buttons[next].focus({ preventScroll: true });
      buttons[next].scrollIntoView({ block: 'nearest' });
      if (moved) sound.play('move', { volume: 0.5 });
    }
    this.selectedChanged?.(this.options[next]);
  }

  placeCursor() {
    const button = this.buttons[this.selected];
    this.cursor.hidden = !button;
    if (!button) return;
    const holder = this.cursor.parentElement;
    const line = button.querySelector('.label') || button;
    const { top } = line.getBoundingClientRect();
    this.cursor.style.transform = `translateY(${top - holder.getBoundingClientRect().top + holder.scrollTop + Math.min(line.offsetHeight, 32) / 2}px)`;
  }

  async choose() {
    const option = this.options[this.selected];
    if (!option || this.over || this.busy) return;
    if (option.unable) {
      sound.play('miss1', { volume: 0.3 });
      this.buttons[this.selected]?.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }], 180);
      return;
    }
    if (option.quiet !== true) sound.play(option.sound || 'choose', { volume: 0.6 });
    this.busy = true;
    try { await option.run?.(); } finally { this.busy = false; }
  }

  focus() {
    const button = this.buttons?.[this.selected];
    button?.focus({ preventScroll: true });
    this.placeCursor();
  }

  opened() { this.placeCursor(); }

  resized() { this.placeCursor(); }

  /** Whatever Escape should do. */
  back() {}

  /** @returns {boolean} whether the key meant something */
  key(event) {
    switch (event.key) {
      case 'ArrowDown': case 's': this.select(this.selected + 1); return true;
      case 'ArrowUp': case 'w': this.select(this.selected - 1); return true;
      case 'Home': this.select(0); return true;
      case 'End': this.select(this.options.length - 1); return true;
      case 'Escape': case 'Backspace': this.back(); return true;
      case 'Enter': case ' ':
        if (event.target.closest?.('button, a, input, summary') && !event.target.classList.contains('option')) return false;
        if (!event.repeat) this.choose();
        return true;
      default: {
        const n = Number(event.key);
        if (event.key >= '1' && event.key <= '9' && this.options[n - 1]) { this.select(n - 1); this.choose(); return true; }
        return false;
      }
    }
  }
}

export const paragraph = text => (typeof text === 'string' ? h('p', {}, rich(text)) : text.text ? h('p', { class: text.kind || '' }, rich(text.text)) : text);

const media = path => new URL(`../../media/${path}`, import.meta.url).href;

export function portrait(name, more = '') {
  const image = h('img.portrait', { src: media(`portraits/${name}.webp`), alt: '', draggable: 'false', class: more });
  image.decode?.().catch(() => {});
  return image;
}

/** A town plan, pinned to whatever's behind it. */
export function plan(town) {
  const { image, turn, flip } = town.picture;
  return h('div.plan.paper', { role: 'img', 'aria-label': `A plan of ${town.name}` },
    h('div.drawing', {}, h('img', { src: media(`towns/${image}.webp`), alt: '', draggable: 'false', style: { transform: `rotate(${turn * 90}deg) scaleX(${flip ? -1 : 1})` } })),
    h('p.caption', {}, town.name));
}

export { theWindow, narrow, media };
