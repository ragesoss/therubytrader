import { h, smart, calm, wait } from '../utilities/dom.js';
import { sound } from '../utilities/sound.js';
import { journey } from '../state/state.js';
import { Hud } from './hud.js';
import { Weather } from './weather.js';

const scene = name => new URL(`../../media/scenes/${name}.webp`, import.meta.url).href;

/** The one window. It holds whichever interface you're looking at, and anything laid on top of it. */
class Window {
  open() {
    this.root = document.getElementById('game');
    const find = selector => this.root.querySelector(selector);
    this.backdrops = find('.backdrops');
    this.main = find('main');
    this.overlays = find('.overlays');
    this.toasts = find('.toasts');
    this.hud = new Hud(find('.hud'), this);
    this.weather = new Weather(find('.weather'));
    this.layers = [];
    this.current = null;

    addEventListener('keydown', event => this.key(event));
    addEventListener('pointerdown', event => {
      if (event.pointerType === 'mouse') sound.unlock();
      this.root.classList.remove('by-key');
    }, { passive: true });
    // A finger doesn't count until it's lifted.
    addEventListener('touchend', () => sound.unlock(), { passive: true });
    addEventListener('click', () => sound.unlock(), { capture: true });
    addEventListener('resize', () => this.top?.resized?.());
  }

  get top() { return this.layers.at(-1) || this.current; }

  /** Put up an interface in place of the last one. @returns {Promise} what came of it */
  show(next) {
    const last = this.current;
    last?.close?.();
    this.current = next;
    const element = next.element = next.build();
    element.classList.add('interface');
    this.main.classList.toggle('full', Boolean(next.full));
    this.root.classList.toggle('over-map', Boolean(next.full));
    this.main.replaceChildren(element);
    this.main.scrollTop = 0;
    this.hud.show(Boolean(journey) && next.hud !== false);
    if (next.scene !== undefined) this.backdrop(next.scene, next.dark);
    next.opened?.();
    if (!this.layers.length) next.focus();
    return next.finished;
  }

  /** Lay something over the top, and take it away again when it's done with. */
  async over(next) {
    const { activeElement } = document;
    this.layers.push(next);
    const element = next.element = next.build();
    element.classList.add('interface');
    // Pressing and letting go beside it puts it away. Letting go there after dragging a slider doesn't.
    let beside = false;
    const holder = h('div.overlay', {
      class: next.kind || '',
      onpointerdown: event => { beside = event.target === holder; },
      onclick: event => { if (beside && event.target === holder) next.back(); }
    }, element);
    this.overlays.append(holder);
    this.main.inert = this.hud.element.inert = true;
    next.opened?.();
    next.focus();
    const value = await next.finished;
    next.close?.();
    this.layers = this.layers.filter(layer => layer !== next);
    holder.classList.add('leaving');
    this.main.inert = this.hud.element.inert = this.layers.length > 0;
    if (!calm()) await wait(140);
    holder.remove();
    if (activeElement?.isConnected) activeElement.focus({ preventScroll: true });
    else this.top?.focus();
    return value;
  }

  backdrop(name, dark = false) {
    this.root.classList.toggle('dark', dark);
    if (this.painted === name) return;
    this.painted = name;
    this.weather.become(name);
    if (!name) return;
    const image = new Image();
    image.src = scene(name);
    const put = () => {
      if (this.painted !== name) return;
      const next = h(`div.backdrop.${name}`, { style: { backgroundImage: `url("${image.src}")` } });
      this.backdrops.append(next);
      requestAnimationFrame(() => requestAnimationFrame(() => next.classList.add('up')));
      setTimeout(() => { while (this.backdrops.children.length > 1 && this.backdrops.lastChild.classList.contains('up')) this.backdrops.firstChild.remove(); }, 1300);
    };
    image.decode().then(put, put);
  }

  /** Something worth mentioning in passing. */
  toast(text, kind = 'news') {
    const note = h('p.toast', { class: kind }, text);
    this.toasts.append(note);
    while (this.toasts.children.length > 3) this.toasts.firstChild.remove();
    setTimeout(() => { note.classList.add('leaving'); setTimeout(() => note.remove(), 400); }, 3600 + text.length * 35);
  }

  /** A jolt, for when something hits you. */
  shake() {
    if (calm()) return;
    this.root.animate([
      { transform: 'translate(0)' }, { transform: 'translate(-7px, 3px)' }, { transform: 'translate(6px, -3px)' },
      { transform: 'translate(-3px, 2px)' }, { transform: 'translate(0)' }
    ], { duration: 260 });
  }

  key(event) {
    if (event.metaKey || event.altKey || event.ctrlKey || event.isComposing) return;
    sound.unlock();
    this.root.classList.add('by-key');
    const typing = event.target.matches?.('input:not([type=range]):not([type=checkbox]), textarea, select');
    if (typing && event.key !== 'Enter' && event.key !== 'Escape') return;
    if (this.top?.key(event)) { event.preventDefault(); return; }
    if (typing) return;
    if (this.hud.key(event)) event.preventDefault();
  }
}

export const theWindow = new Window();
export { smart };
