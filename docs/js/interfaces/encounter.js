import { Interface, theWindow } from './interface.js';
import { figure } from './figures.js';
import { h, swap, wait, calm } from '../utilities/dom.js';
import { icon } from './icons.js';
import { sound, voice } from '../utilities/sound.js';
import { journey, takeNews } from '../state/state.js';
import { settings } from '../state/saves.js';
import { isBoss } from '../concepts/foes.js';
import { count, MONEY } from '../concepts/goods.js';
import {
  chanceToHit, chanceToBeHit, chanceToRun, canParley, chanceToParley, canFeed, chanceToFeed, appetite, damageFrom, prospects
} from '../actions/encounter_actions.js';
import { percent } from '../utilities/words.js';

const range = ([least, most]) => (least === most ? `${least}` : `${least} to ${most}`);

/** You, and something else that wants to be where you are. Finishes with 'won', 'away', 'peace' or 'dead'. */
export class Encounter extends Interface {
  /** @param goOn what the last option says, once it's over */
  constructor(fight, { heading, goOn, scene, said = [] }) {
    super();
    Object.assign(this, { fight, title: heading, goOn, scene, said });
  }

  get kind() { return 'encounter'; }

  build() {
    const element = super.build();
    const { foe, kind } = this.fight;
    this.head(this.title);
    this.tally = h('p.tally');
    this.log = h('ol.log', { 'aria-live': 'polite' });
    swap(this.telling, this.tally, this.log);
    this.telling.removeAttribute('aria-live');
    this.figure = figure(foe.art);
    this.foeBar = h('i');
    this.foeLife = h('span');
    this.stage = h('div.stage', { class: this.figure.classList.contains('flush') ? 'flush' : '' }, this.figure);
    this.picture(this.stage, h('figcaption.foe-life', {}, h('span.bar', {}, this.foeBar), this.foeLife));
    if (!journey.adventurer.experience[foe.key]) this.write(kind.about, 'quiet');
    for (const line of this.said) this.write(line, 'bad');
    this.drawLives();
    this.setOptions();
    return element;
  }

  opened() {
    super.opened();
    while (this.overfull()) this.log.firstChild.remove();
    sound.music('battle');
    sound.play(voice(this.fight.kind, 'attack'), { volume: 0.7 });
    const shot = this.fight.opening();
    if (shot) {
      sound.play('throw');
      this.write(shot.text, 'good');
      this.strike(shot.hit);
      this.drawLives();
      this.setOptions();
      if (this.fight.over) this.finishUp();
    }
  }

  close() { theWindow.root.classList.remove('grave'); }

  drawLives() {
    const { foe } = this.fight;
    const { adventurer } = journey;
    const life = Math.max(0, foe.life);
    this.foeBar.style.width = `${life / foe.maxLife * 100}%`;
    swap(this.foeLife, `${life}/${foe.maxLife}`);
    if (!this.fight.over) {
      const [outlook, feeling] = prospects(foe);
      swap(this.tally, `You have ${adventurer.life} life. The enemy has ${foe.life} life. `, h(`b.outlook.${outlook}`, {}, feeling));
    }
    if (this.fight.over === 'won') swap(this.tally, `You have ${adventurer.life} life, and the enemy is dead.`);
    else if (this.fight.over) swap(this.tally, `You have ${Math.max(0, adventurer.life)} life.`);
    theWindow.hud.update();
  }

  /** Keep to the space there is until it's over, so that "Fight" stays under your finger. */
  write(text, kind = '') {
    const { log, fight } = this;
    log.append(h('li', { class: kind }, text));
    log.classList.toggle('over', Boolean(fight.over));
    while (log.children.length > 4 || this.overfull()) log.firstChild.remove();
  }

  overfull() {
    const { firstChild, lastChild, clientHeight } = this.log;
    return !this.fight.over && firstChild !== lastChild && lastChild.offsetTop + lastChild.offsetHeight - firstChild.offsetTop > clientHeight + 1;
  }

  setOptions() {
    const { fight } = this;
    const { foe } = fight;
    const { adventurer } = journey;
    const { kit, goods } = adventurer;
    const portion = appetite(foe);
    this.offer([
      { key: 'fight', label: 'Fight', quiet: true, note: `${percent(chanceToHit(foe))} to hit, for ${range(adventurer.damageRange)}. It hits you ${percent(chanceToBeHit(foe))} of the time, for ${range(damageFrom(foe))}.`, run: () => this.play(fight.fight(), 'sword') },
      !fight.noEscape && { key: 'run', label: 'Run!', quiet: true, note: `${percent(chanceToRun(foe))} chance, going by your stealth`, run: () => this.play(fight.run(), 'run') },
      canParley(foe) && { key: 'parley', label: 'Try to talk your way out of it', quiet: true, note: `${percent(chanceToParley(foe))} chance, going by your streetwise`, run: () => this.parley() },
      canFeed(foe) && goods.food >= portion && { key: 'feed', label: `Throw it ${count('food', portion)}`, quiet: true, note: `${percent(chanceToFeed(foe))} chance, going by your survival`, run: () => this.play(fight.feed(), 'throw') },
      kit.herring > 0 && !fight.boss && { key: 'herring', icon: icon('herring'), label: 'Throw a red herring', quiet: true, note: `You have ${kit.herring}. It never fails.`, run: () => this.play(fight.throwHerring(), 'throw') },
      kit.draught > 0 && adventurer.life < adventurer.maxLife && { key: 'draught', icon: icon('draught'), label: 'Drink a healing draught', quiet: true, note: `You have ${kit.draught}. Gives back 12 life.`, run: () => this.play(fight.drinkDraught(), 'potion') },
      kit.snake_oil > 0 && { key: 'snake_oil', icon: icon('snake_oil'), label: 'Drink the snake oil', quiet: true, note: `You have ${kit.snake_oil}. It might do anything.`, run: () => this.play(fight.drinkSnakeOil(), 'potion') }
    ], { keep: true });
  }

  async parley() {
    const result = this.fight.parley();
    if (!result.offer) { await this.play(result, 'talk'); return; }
    this.write(result.text);
    sound.play('note', { volume: 0.5 });
    this.offer([
      { label: `Pay the ${result.offer} ${MONEY}`, sound: 'coins', run: () => this.play(this.fight.payToll(), 'pay') },
      { label: 'Fight', quiet: true, run: () => this.play(this.fight.fight(), 'sword') }
    ]);
    this.focus();
  }

  /** Act out what just happened. */
  async play(result, manner) {
    const { fight } = this;
    const pace = calm() ? 0 : settings.brisk ? 90 : 230;
    if (manner === 'sword') {
      sound.play(result.hit ? 'sword' : `miss${1 + Math.floor(Math.random() * 3)}`, { volume: 0.7 });
      if (result.hit) sound.play(voice(fight.kind, fight.foe.life > 0 ? 'hit' : 'die'), { after: 0.09, volume: 0.8 });
    } else if (['throw', 'potion'].includes(manner)) sound.play(manner);
    else if (manner === 'run' && fight.over) sound.play('hooves', { volume: 0.4 });
    if (result.hit) this.strike(result.hit);
    else if (manner === 'sword') this.float('miss', 'missed');
    if (result.healed) { sound.play('heal', { after: 0.2, volume: 0.6 }); this.float(`+${result.healed}`, 'healed', true); }
    if (result.hurt) {
      await wait(pace);
      sound.play(voice(fight.kind, 'attack'), { volume: 0.7 });
      sound.play(`you-hit${1 + Math.floor(Math.random() * 2)}`, { after: 0.1, volume: 0.7 });
      this.stage.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-34px) scale(1.03)' }, { transform: 'translateX(0)' }], { duration: 230, easing: 'ease-out' });
      this.float(`−${result.hurt}`, 'hurt', true);
      theWindow.shake();
    }
    this.write(result.text, result.hurt && !result.hit ? 'bad' : fight.over && fight.over !== 'dead' ? 'good' : '');
    if (result.aftermath) this.write(result.aftermath, 'good');
    this.drawLives();
    if (fight.over) {
      this.finishUp();
      await wait(Math.max(pace, 90) * 1.5); // or you might be gone before you've seen what it had
      return;
    }
    if (pace) await wait(pace * 0.6);
    this.setOptions();
    this.focus();
  }

  strike(damage) {
    this.float(`−${damage}`, damage >= this.fight.foe.maxLife * 0.5 ? 'dealt big' : 'dealt');
    if (calm()) return;
    this.figure.animate([
      { transform: 'translateX(0)', filter: 'brightness(1)' }, { transform: 'translateX(16px) rotate(1.5deg)', filter: 'brightness(2.2) saturate(.4)' }, { transform: 'translateX(0)', filter: 'brightness(1)' }
    ], { duration: 260, easing: 'ease-out' });
  }

  /** A number that rises and fades, over it or over you. */
  float(text, kind, mine = false) {
    const note = h('span.float', { class: kind }, text);
    (mine ? this.words : this.stage).append(note);
    setTimeout(() => note.remove(), 1000);
  }

  finishUp() {
    const { fight } = this;
    this.stage.classList.add(fight.over);
    for (const { text, kind } of takeNews()) this.write(text, kind);
    if (fight.over === 'dead') {
      sound.music(null);
      this.offer([{ label: 'You have died!', run: () => this.finish('dead') }]);
    } else {
      if (fight.over === 'won' && isBoss(fight.foe.key)) sound.play('fanfare', { after: 0.4, volume: 0.7 });
      this.offer([{ label: this.goOn, run: () => this.finish(fight.over) }]);
    }
    this.focus();
  }

  key(event) {
    const at = { f: 'fight', r: 'run' }[event.key];
    const option = at ? this.options.findIndex(entry => entry.key === at) : -1;
    if (option >= 0) { this.select(option, { quietly: true }); this.choose(); return true; }
    return super.key(event);
  }
}
