import { Interface, theWindow } from './interface.js';
import { figure } from './figures.js';
import { h, wait, calm } from '../utilities/dom.js';
import { icon } from './icons.js';
import { sound } from '../utilities/sound.js';
import { journey } from '../state/state.js';
import { RUBIES_NEEDED } from '../concepts/quests/ascend.js';
import { WONDER_KEYS } from '../concepts/wonders.js';
import { FOE_KEYS } from '../concepts/foes.js';
import { number, plural, days } from '../utilities/words.js';

const LAST = [
  'You put the first ruby in the gate, and then the second. It takes a while. Turritopsis counts under their breath.',
  'At a hundred there\'s a sound like a very old lock changing its mind.',
  'The wall behind the gate isn\'t there any more. It\'s morning, on the other side. It has been morning there for some time.',
  'You think about Flossvale, and the kitchen knife, and the first goblin. Then you wipe your feet, because you were brought up properly, and go in.'
];

/** A hundred rubies, one after another. */
export class Ascension extends Interface {
  constructor() {
    super();
    this.scene = 'statue';
    this.line = 0;
  }

  get kind() { return 'ascending'; }

  build() {
    const element = super.build();
    this.heading.hidden = true;
    this.ask(null);
    this.picture(h('div.rising', { 'aria-hidden': 'true' }));
    this.next();
    return element;
  }

  opened() {
    super.opened();
    sound.music('ascension');
    this.raise();
  }

  next() {
    this.say(LAST[this.line]);
    this.line += 1;
    this.offer([{ label: this.line < LAST.length ? 'Go on' : 'Go in', run: () => { if (this.line < LAST.length) { this.next(); this.focus(); } else this.finish(); } }]);
  }

  async raise() {
    const { adventurer } = journey;
    const from = adventurer.goods.rubies;
    const field = this.frame.querySelector('.rising');
    for (let i = 1; i <= RUBIES_NEEDED; i++) {
      adventurer.goods.rubies = from - i;
      theWindow.hud.update();
      if (!this.over && !calm()) {
        const across = (i * 0.618) % 1;
        const gem = h('i.gem', { style: { left: `${across * 92}%`, animationDelay: `${(i % 7) * 0.05}s`, fontSize: `${1.1 + (i * 0.37 % 1) * 1.3}rem` } }, icon('rubies'));
        field.append(gem);
        setTimeout(() => gem.remove(), 4200);
        if (i % 4 === 1) sound.play('coins', { volume: 0.16, rate: 1 + i / 160 });
        await wait(85);
      }
    }
  }

  key(event) { return super.key(event) || true; }
}

/** "You have ascended!" */
export class YouHaveAscended extends Interface {
  constructor(map) {
    super();
    this.map = map;
    this.scene = 'statue';
  }

  get kind() { return 'ascended'; }

  get hud() { return false; }

  build() {
    const element = super.build();
    const { adventurer, tally, day, towns } = journey;
    const visited = Object.values(towns).filter(town => town.visits > 0).length;
    this.head('You have ascended!');
    this.say(`${adventurer.name} of Flossvale left ${journey.gate} on day ${day}, and will be along shortly. There's no hurry. There's never any hurry, now.`);
    const facts = [
      [days(day), 'from the first morning to the last'],
      [`${visited} of ${Object.keys(towns).length} towns`, `and ${plural(tally.leagues || 0, 'league')} between them`],
      [`${number(tally.slain || 0)} foes`, `of ${Object.keys(adventurer.experience).length} kinds out of ${FOE_KEYS.length}; you ${tally.fled ? `ran away ${times(tally.fled)}` : 'never ran away'}`],
      [`${number(tally.sold || 0)} things sold`, tally.bestSale ? `the best of them ${tally.bestSale.n} ${tally.bestSale.good} in ${tally.bestSale.town}, for a profit of ${number(tally.bestSale.profit)}` : ''],
      [`${plural(tally.dungeons || 0, 'dungeon')}`, `cleared, and ${plural(tally.errands || 0, 'errand')} run`],
      [`${tally.wonders || 0} of ${WONDER_KEYS.length} wonders`, tally.deaths ? `and you died ${times(tally.deaths)}, on the way to not dying` : 'and you never died once']
    ];
    this.telling.append(h('dl.facts', {}, facts.map(([what, about]) => h('div', {}, h('dt', {}, what), h('dd', {}, about)))));
    this.ask(null);
    this.picture(h('div.trace.paper', {}, this.drawTrace(), h('p.caption', {}, `The travels of ${adventurer.name}`)), figure(adventurer.look));
    this.offer([{ label: 'Rest on your laurels', run: () => this.finish() }]);
    return element;
  }

  opened() { super.opened(); sound.play('holy'); }

  /** Everywhere you went, in the order you went there. */
  drawTrace() {
    const size = 900;
    const canvas = h('canvas', { width: size, height: size, role: 'img', 'aria-label': 'A map of everywhere you went' });
    const context = canvas.getContext('2d');
    const k = size / 4096;
    const picture = this.map.pictures.find(copy => copy.width >= size) || this.map.pictures.at(-1);
    context.imageSmoothingQuality = 'high';
    context.drawImage(picture, 0, 0, size, size);
    context.fillStyle = 'rgba(20, 18, 31, .35)';
    context.fillRect(0, 0, size, size);
    const places = journey.path.map(([name]) => journey.towns[name] || journey.dungeons[name]).filter(Boolean);
    context.lineCap = 'round';
    context.lineJoin = 'round';
    for (const [colour, width] of [['rgba(20, 18, 31, .8)', 7], ['#ff4d6d', 3.4]]) {
      context.beginPath();
      places.forEach((place, i) => {
        const x = place.x * k;
        const y = place.y * k;
        if (!i) { context.moveTo(x, y); return; }
        const last = places[i - 1];
        // Bow each leg a little, so that going back and forth shows.
        const mx = (last.x + place.x) / 2 * k + (place.y - last.y) * k * 0.09;
        const my = (last.y + place.y) / 2 * k - (place.x - last.x) * k * 0.09;
        context.quadraticCurveTo(mx, my, x, y);
      });
      context.strokeStyle = colour;
      context.lineWidth = width;
      context.stroke();
    }
    for (const place of new Set(places)) {
      context.beginPath();
      context.arc(place.x * k, place.y * k, 5, 0, 7);
      context.fillStyle = place.name === journey.gate ? '#ffd972' : '#fff';
      context.fill();
      context.strokeStyle = '#14121f';
      context.lineWidth = 2;
      context.stroke();
    }
    return canvas;
  }
}

const times = n => (n === 1 ? 'once' : n === 2 ? 'twice' : `${number(n)} times`);
