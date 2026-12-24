import { Interface, portrait } from './interface.js';
import { figure } from './figures.js';
import { h, swap } from '../utilities/dom.js';
import { icon } from './icons.js';
import { sound } from '../utilities/sound.js';
import { SKILLS, SKILL_NOTES } from '../concepts/skills.js';
import { nameAnIsle, FIRST_ISLE } from '../concepts/namesakes.js';
import { Random } from '../utilities/random.js';
import { raise, sketch } from '../state/background.js';
import { capitalize, commaList } from '../utilities/words.js';
import { BIOMES } from '../concepts/biome.js';

export const LOOKS = ['you_kaleh', 'you_jessica', 'you_haldric', 'you_nym', 'you_garak', 'you_elyssa', 'you_baldras', 'you_relana', 'you_zhul', 'you_explorer'];
const NAMES = ['Tamandua', 'Genetta', 'Potos', 'Nasua', 'Alopex', 'Zapus', 'Lemmus', 'Civetta', 'Fennecus', 'Mazama', 'Tapirus', 'Okapia', 'Suricata', 'Dasypus', 'Manis', 'Bettongia'];

const pick = list => list[Math.floor(Math.random() * list.length)];

/** A name, and a face to go with it. */
export class WhatIsYourName extends Interface {
  /** @param before what you said the last time you were asked */
  constructor(before) {
    super();
    this.suggestion = before?.name || pick(NAMES);
    this.look = before?.look || pick(LOOKS);
  }

  get kind() { return 'naming'; }

  get scene() { return 'grassland'; }

  get hud() { return false; }

  build() {
    const element = super.build();
    this.head('What is your name, adventurer?');
    this.input = h('input.name-input', {
      type: 'text', maxlength: 18, placeholder: this.suggestion, autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false', 'aria-labelledby': `${this.id}-heading`
    });
    this.faces = h('div.faces', { role: 'radiogroup', 'aria-label': 'What do you look like?' }, LOOKS.map(look =>
      h('button.face', { type: 'button', role: 'radio', 'aria-label': `Face ${LOOKS.indexOf(look) + 1}`, data: { look }, onclick: () => this.wear(look) }, portrait(look))));
    swap(this.telling, this.input, this.faces);
    this.ask(null);
    this.offer([
      { label: 'That\'s me', run: () => this.finish({ name: this.input.value.trim().replace(/[<>"]/g, '') || this.suggestion, look: this.look }) },
      { label: 'Back', run: () => this.finish(null) }
    ]);
    this.wear(this.look);
    return element;
  }

  wear(look) {
    this.look = look;
    for (const face of this.faces.children) face.setAttribute('aria-checked', String(face.dataset.look === look));
    this.picture(figure(look));
  }

  focus() { this.input.focus(); }

  back() { this.finish(null); }

  key(event) {
    const typing = event.target === this.input;
    if (typing && event.key === 'Enter') { this.select(0, { quietly: true }); this.choose(); return true; }
    if (typing && event.key === 'Escape') { this.back(); return true; }
    if (typing) return false;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      const by = event.key === 'ArrowRight' ? 1 : -1;
      this.wear(LOOKS[(LOOKS.indexOf(this.look) + by + LOOKS.length) % LOOKS.length]);
      sound.play('move', { volume: 0.5 });
      return true;
    }
    return super.key(event);
  }
}

export class WhatIsYourStrongestSkill extends Interface {
  constructor({ look }) { super(); this.look = look; }

  get kind() { return 'skill-choice'; }

  get scene() { return 'grassland'; }

  get hud() { return false; }

  build() {
    const element = super.build();
    this.head('What is your strongest skill?');
    this.ask(null);
    this.picture(figure(this.look));
    this.offer(SKILLS.map(skill => ({ key: skill, icon: icon(skill), label: capitalize(skill), note: SKILL_NOTES[skill], run: () => this.finish(skill) })));
    return element;
  }

  back() { this.finish(null); }
}

/** Every isle has a name, and every name has an isle. */
export class WhichIsle extends Interface {
  constructor(name = null) {
    super();
    this.random = new Random(Date.now());
    this.name = name || nameAnIsle(this.random);
  }

  get kind() { return 'isle-choice'; }

  get scene() { return 'voyage'; }

  get hud() { return false; }

  build() {
    const element = super.build();
    this.head('Which isle is home?');
    this.ask(null);
    this.sheet = h('div.sketch.paper', {}, h('div.sea'));
    this.picture(this.sheet);
    this.input = h('input.isle-input', { type: 'text', maxlength: 28, placeholder: 'or type a name', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Raise the isle with this name' });
    this.words.append(h('form.isle-form', { onsubmit: event => { event.preventDefault(); const name = this.input.value.trim().toLowerCase(); if (name) this.look(name); } }, this.input, h('button.small-button', { type: 'submit' }, 'Raise it')));
    this.offer([
      { key: 'go', label: 'This one', run: async () => { await this.looking; if (this.world) this.finish(this.world); } },
      { key: 'other', label: 'Show me another', run: () => this.look(nameAnIsle(this.random)) },
      { key: 'first', label: 'The first isle', note: 'Where the traders of 2019 made landfall.', run: () => this.look(FIRST_ISLE) },
      { label: 'Back', run: () => this.finish(null) }
    ]);
    return element;
  }

  opened() { super.opened(); this.look(this.name); }

  look(name) {
    this.looking ||= this.raise(name)
      .catch(() => this.say(`You can't make out ${name} through the fog. Your connection may have dropped. Try again, or try another.`))
      .finally(() => { this.looking = null; this.sheet.classList.remove('raising'); });
    return this.looking;
  }

  async raise(name) {
    this.sheet.classList.add('raising');
    this.say(`${capitalize(name)} rises out of the sea…`);
    await new Promise(resolve => setTimeout(resolve, 60));
    const world = await raise(name);
    const canvas = await sketch(world);
    const { towns, island } = world;
    this.world = world;
    swap(this.sheet, canvas, h('p.caption', {}, name === FIRST_ISLE ? 'The First Isle' : name.replace(/\b[a-z]/g, letter => letter.toUpperCase())));
    const home = towns.Flossvale;
    const pin = h('i.pin', { title: 'Flossvale', style: { left: `${home.x / 40.96}%`, top: `${home.y / 40.96}%` } });
    this.sheet.append(pin);
    this.say(`Seventy towns, and ${commaList(lieOfTheLand(island))} between them. You'd start from Flossvale, ${BIOMES[home.biome].place === 'the riverbank' ? 'on the river' : `in ${BIOMES[home.biome].place}`.replace('in the coast', 'on the coast').replace('in the lakeshore', 'on the lakeshore')}.`);
  }

  back() { this.finish(null); }

  key(event) {
    if (event.target === this.input) return event.key === 'Escape' ? (this.back(), true) : false;
    if (event.key === 'ArrowRight') { this.look(nameAnIsle(this.random)); return true; }
    return super.key(event);
  }
}

const NOTABLE = {
  mountain: 'mountains', temperate_deciduous_forest: 'woodland', taiga: 'taiga', tropical_rain_forest: 'jungle', grassland: 'grassland',
  subtropical_desert: 'desert', marsh: 'marsh', snow: 'snowfields', tundra: 'tundra', temperate_rain_forest: 'rainforest', temperate_desert: 'steppe', shrubland: 'scrub'
};

/** The three things there's most of, allowing for what's usual. */
function lieOfTheLand(island) {
  const usual = { mountain: 1, temperate_deciduous_forest: 1.5, taiga: 1.1, tropical_rain_forest: 0.8, grassland: 1.6, subtropical_desert: 0.8, marsh: 0.3, snow: 0.6, tundra: 0.7, temperate_rain_forest: 0.7, temperate_desert: 1, shrubland: 1 };
  const keys = Object.keys(BIOMES);
  return Object.keys(NOTABLE).map(key => [NOTABLE[key], island.counts[keys.indexOf(key)] / usual[key]])
    .sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name]) => name);
}
