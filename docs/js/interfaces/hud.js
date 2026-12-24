import { h, swap, calm, narrow } from '../utilities/dom.js';
import { icon } from './icons.js';
import { journey } from '../state/state.js';
import { settings, changeSettings } from '../state/saves.js';
import { sound } from '../utilities/sound.js';
import { RUBIES_NEEDED } from '../concepts/quests/ascend.js';
import { carried } from '../concepts/errands.js';
import { number, capitalize, percent } from '../utilities/words.js';
import { MONEY } from '../concepts/goods.js';

/** The strip along the top: "You have 20 life. You have 100 copper. Your pack weighs 0." */
export class Hud {
  constructor(element, window) {
    this.element = element;
    this.window = window;
    this.shown = {};
    this.look = h('img.look', { alt: '' });
    this.name = h('b.who');
    this.life = this.stat('heart', 'life', h('span.bar', {}, h('i')));
    this.money = this.stat('copper', MONEY);
    this.rubies = this.stat('rubies', 'rubies');
    this.weight = this.stat('pack', 'weight');
    this.day = this.stat('day', 'day');
    this.journalButton = this.button('journal', 'Journal (J)', () => this.openJournal());
    this.soundButton = this.button('sound', 'Sound (M)', () => this.toggleSound());
    this.menuButton = this.button('menu', 'Menu', () => this.openMenu());
    swap(element,
      h('button.you', { type: 'button', title: 'Journal (J)', onclick: () => this.openJournal() }, this.look, this.name),
      h('div.stats', {}, [this.life, this.money, this.rubies, this.weight, this.day].map(stat => stat.element)),
      h('div.buttons', {}, this.journalButton, this.soundButton, this.menuButton));
    this.drawSound();
    addEventListener('resize', () => this.update());
  }

  stat(picture, name, extra) {
    const value = h('span.value');
    const element = h(`div.stat.${picture}`, { title: capitalize(name) }, icon(picture), extra, value, h('span.unit', {}, name));
    return { element, value, name };
  }

  button(picture, title, run) {
    return h('button.tool', { type: 'button', title, 'aria-label': title, onclick: () => { sound.play('choose', { volume: 0.5 }); run(); } }, icon(picture));
  }

  show(shown) {
    this.element.hidden = !shown;
    this.window.root.classList.toggle('with-hud', shown);
    if (shown) this.update();
  }

  update() {
    if (!journey || this.element.hidden) return;
    const { adventurer, day } = journey;
    if (this.shown.look !== adventurer.look) {
      this.look.src = new URL(`../../media/portraits/${adventurer.look}.webp`, import.meta.url).href;
      this.shown.look = adventurer.look;
    }
    this.name.textContent = adventurer.name;
    this.count(this.life, adventurer.life, n => `${n}/${adventurer.maxLife}`);
    const share = Math.max(0, adventurer.life / adventurer.maxLife);
    this.life.element.querySelector('.bar i').style.width = `${share * 100}%`;
    this.life.element.classList.toggle('low', share <= 0.35);
    this.count(this.money, adventurer.money, number);
    const tight = narrow();
    this.count(this.rubies, adventurer.goods.rubies, n => (tight ? n : `${n}/${RUBIES_NEEDED}`));
    const load = Math.ceil(adventurer.weight + carried());
    this.count(this.weight, load, n => (tight ? percent(n / adventurer.capacity) : `${number(n)}/${number(adventurer.capacity)}`));
    this.weight.element.classList.toggle('full', load >= adventurer.capacity * 0.98);
    this.count(this.day, day, n => (tight ? n : `Day ${n}`));
  }

  /** Run the numbers up or down to where they're going. */
  count(stat, to, format) {
    const from = stat.at ?? to;
    stat.at = to;
    cancelAnimationFrame(stat.frame);
    if (from === to || calm()) { stat.value.textContent = format(to); return; }
    stat.element.classList.remove('up', 'down');
    void stat.element.offsetWidth;
    stat.element.classList.add(to > from ? 'up' : 'down');
    const start = performance.now();
    const step = now => {
      const t = Math.min(1, (now - start) / 420);
      stat.value.textContent = format(Math.round(from + (to - from) * (1 - (1 - t) ** 3)));
      if (t < 1) stat.frame = requestAnimationFrame(step);
    };
    stat.frame = requestAnimationFrame(step);
  }

  forget() { for (const stat of [this.life, this.money, this.rubies, this.weight, this.day]) stat.at = undefined; this.shown = {}; }

  drawSound() {
    swap(this.soundButton, icon(settings.muted ? 'quiet' : 'sound'));
    this.soundButton.setAttribute('aria-pressed', String(!settings.muted));
  }

  toggleSound() {
    changeSettings({ muted: !settings.muted });
    sound.adjust();
    this.drawSound();
  }

  async openJournal(page) {
    if (!journey || this.window.layers.length || this.window.current?.busy) return;
    const { Journal } = await import('./journal.js');
    await this.window.over(new Journal(page));
    this.update();
  }

  async openMenu() {
    if (this.window.layers.length) return;
    const { Menu } = await import('./menu.js');
    await this.window.over(new Menu());
  }

  key(event) {
    if (this.window.layers.length) return false;
    switch (event.key) {
      case 'j': case 'l': if (this.element.hidden) return false; this.openJournal(event.key === 'l' ? 'prices' : undefined); return true;
      case 'm': this.toggleSound(); return true;
      default: return false;
    }
  }
}
