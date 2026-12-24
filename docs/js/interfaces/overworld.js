import { Interface, narrow, theWindow } from './interface.js';
import { MapView } from './map_view.js';
import { ago } from './at_market.js';
import { h, swap, rich, wait, calm } from '../utilities/dom.js';
import { icon } from './icons.js';
import { sound } from '../utilities/sound.js';
import { journey, world } from '../state/state.js';
import { settings } from '../state/saves.js';
import { drawMap } from '../state/background.js';
import { known, versusUsual } from '../state/ledger.js';
import { GOOD_KEYS, MONEY } from '../concepts/goods.js';
import { suspects } from '../concepts/quests/ascend.js';
import { describe } from '../concepts/errands.js';
import { overlandFrom, placeNow, townsInReach, waysTo } from '../actions/travel_actions.js';
import { along } from '../utilities/paths.js';
import { capitalize, days, number, plural } from '../utilities/words.js';

let view = null;

/** The map of this isle. It takes a while to draw, so it's kept until you leave. */
export async function mapView(report) {
  if (view?.world !== world) {
    const painting = await drawMap(world, report);
    view = new MapView(world, painting);
  }
  return view;
}

const FEW = 12; // suspects, before it's worth marking them

export class Overworld extends Interface {
  constructor(map) {
    super();
    this.map = map;
    this.full = true;
    this.scene = null;
    this.from = placeNow();
    this.good = Overworld.good || null;
    this.near = new Map(townsInReach().map(entry => [entry.town, entry.cost]));
    const { range } = journey.adventurer;
    this.reach = overlandFrom(this.from);
    for (const dungeon of Object.values(journey.dungeons)) {
      const cost = this.reach.costTo(dungeon);
      if (dungeon.known && dungeon !== this.from && cost <= range) this.near.set(dungeon, cost);
    }
    this.ways = new Map();
  }

  get kind() { return 'map-screen'; }

  build() {
    this.heading = h('h1', { id: `${this.id}-heading` }, 'Where do you want to travel?');
    this.goods = h('div.sift', { role: 'group', 'aria-label': 'Show what you know of the price of' },
      GOOD_KEYS.map(good => h('button', { type: 'button', title: `Prices of ${good}`, 'aria-label': `Show prices of ${good}`, data: { good }, onclick: () => this.sift(good) }, icon(good))));
    this.list = h('ol.options', { role: 'list', 'aria-labelledby': `${this.id}-heading` });
    this.cursor = h('i.cursor', { 'aria-hidden': 'true' });
    this.choosing = h('div.choosing', {}, this.cursor, this.list);
    this.panel = h('div.atlas', {}, this.heading, this.goods, this.choosing,
      h('button.option.leave', { type: 'button', onclick: () => this.back() }, h('span.label', {}, this.from.population ? `Stay in ${this.from.name}` : 'Go back')));
    this.card = h('aside.card.paper', { 'aria-live': 'polite' });
    const tool = (title, sign, run, kind = '') => h('button', { type: 'button', class: kind, title, 'aria-label': title, onclick: run }, sign);
    this.tools = h('div.map-tools', {}, tool('Closer', '+', () => this.map.zoom(1.5), 'zoom'), tool('Further away', '−', () => this.map.zoom(1 / 1.5), 'zoom'), tool('Back to where you are', icon('boot'), () => this.look()),
      h('button.stay', { type: 'button', title: 'Stay here', 'aria-label': 'Stay here', onclick: () => this.back() }, '×'),
      h('button.list-toggle', { type: 'button', 'aria-expanded': 'false', onclick: () => this.toggleList() }, 'List'));
    const element = h('section.map-screen', {}, this.map.canvas, this.panel, this.card, this.tools);
    this.map.onPick = (place, twice) => this.picked(place, twice);
    this.map.route = null;
    this.map.walker = null;
    this.map.trail = null;
    this.drawGoods();
    this.markPlaces();
    this.map.reachTo(this.reach, journey.adventurer.range);
    const places = [...this.near.keys()].sort((a, b) => this.time(a) - this.time(b) || this.near.get(a) - this.near.get(b));
    this.offer(places.map(place => this.optionFor(place)));
    this.element = element;
    return element;
  }

  opened() {
    sound.music('road');
    this.map.fit();
    this.look(0);
    if (this.options.length) this.select(0, { quietly: true }); else this.drawCard(null);
  }

  close() { this.map.onPick = null; this.map.hovered = null; }

  resized() { this.placeCursor(); this.inset(); this.map.fit(); }

  /** How soon you could be there, whichever way you go. */
  time(place) {
    const { land, sea } = this.waysTo(place);
    return Math.min(land?.days ?? Infinity, sea?.days ?? Infinity);
  }

  waysTo(place) {
    if (!this.ways.has(place)) this.ways.set(place, this.near.has(place) ? waysTo(place) : {});
    return this.ways.get(place);
  }

  optionFor(place) {
    const errands = journey.errands.filter(errand => errand.to === place.name).length;
    const { land, sea } = this.waysTo(place);
    const how = [land && days(land.days), sea && (!land || sea.days < land.days) && `${days(sea.days)} by sea`].filter(Boolean).join(', or ');
    return {
      key: place, label: place.name,
      note: [place.population ? place.kind.replace(/^an? /, '') : 'dungeon', how, place.population && !place.visits && 'new to you', errands && plural(errands, 'errand')].filter(Boolean).join(' · '),
      run: () => this.go()
    };
  }

  /** A town in the list is only looked at when you press it. Setting off is another matter. */
  button(option, i) {
    let clicks = 0; // on this one: half of a double-click might have been on something else
    return h('button.option', { type: 'button', onclick: () => { clicks += 1; this.select(i, { quietly: true }); this.show(); }, ondblclick: () => { if (clicks > 1) this.go(); }, onfocus: () => this.select(i, { quietly: true }) },
      h('span.label', {}, option.label), h('span.note', {}, option.note));
  }

  selectedChanged(option) { this.consider(option.key); }

  picked(place, twice) {
    if (place === this.from) return;
    const at = this.options.findIndex(option => option.key === place);
    if (at >= 0) this.select(at, { quietly: true }); else { for (const button of this.buttons) button.classList.remove('selected'); this.cursor.hidden = true; this.consider(place); }
    this.buttons[at]?.scrollIntoView({ block: 'nearest' });
    if (twice && at >= 0) this.go(); else sound.play('move', { volume: 0.5 });
  }

  /** Look at somewhere, and work out how you'd get there. */
  consider(place) {
    if (place === this.place) return;
    this.place = place;
    const { land, sea } = this.waysTo(place);
    this.bySea = Boolean(sea) && (!land || sea.days < land.days - 1);
    this.drawCard(place);
    this.takeWay(this.bySea);
    this.map.select(place);
    this.show();
  }

  takeWay(bySea) {
    this.bySea = bySea;
    this.map.route = this.way || null;
    for (const button of this.card.querySelectorAll('.way')) button.classList.toggle('selected', (button.dataset.by === 'sea') === bySea);
    this.map.draw();
  }

  get way() { const ways = this.waysTo(this.place); return this.bySea ? ways.sea : ways.land; }

  go(way = this.way) {
    if (!way || this.over) return;
    sound.play(way.bySea ? 'ship' : 'choose', { volume: 0.6 });
    this.finish({ way });
  }

  // ---- the map ----

  markPlaces() {
    const few = !journey.gateFound && journey.clues.length ? suspects() : [];
    const { good } = this;
    const here = this.from.population && good ? this.from.market.price(good) : null;
    const rate = journey.adventurer.sellingRate();
    const marks = Object.values(journey.towns).map(town => {
      const mark = {
        place: town, state: town === this.from ? 'here' : this.near.has(town) ? 'near' : 'far', size: town.size[2] === 'metropolis' ? 'metropolis' : town.size[2],
        visited: town.visits > 0, alert: journey.errands.some(errand => errand.to === town.name),
        suspect: few.length <= FEW && few.includes(town), gate: journey.gateFound && town.name === journey.gate
      };
      const price = good && known(town.name, good);
      if (price) {
        mark.tag = number(price.price);
        const off = here === null ? versusUsual(good, price.price) : town === this.from ? 0 : price.price * rate > here * 1.02 ? 1 : price.price < here * 0.9 ? -1 : 0;
        mark.tagKind = off > 0.05 ? 'dear' : off < -0.05 ? 'cheap' : '';
      }
      return mark;
    });
    for (const dungeon of Object.values(journey.dungeons)) {
      if (dungeon.known) marks.push({ place: dungeon, state: dungeon === this.from ? 'here' : this.near.has(dungeon) ? 'near' : 'far', dungeon: true, cleared: dungeon.cleared !== null });
    }
    this.map.mark(marks);
  }

  sift(good) {
    this.good = Overworld.good = this.good === good ? null : good;
    sound.play('move', { volume: 0.5 });
    this.drawGoods();
    this.markPlaces();
    this.drawCard(this.place);
    this.takeWay(this.bySea);
  }

  drawGoods() { for (const button of this.goods.children) button.setAttribute('aria-pressed', String(button.dataset.good === this.good)); }

  inset() {
    const { map } = this;
    if (narrow()) {
      const beside = this.card.offsetWidth < map.width * 0.7; // a phone on its side
      map.insets = beside ? { left: this.card.offsetWidth + 10, right: 50, top: 44, bottom: 0 } : { left: 0, right: 0, top: 44, bottom: this.card.offsetHeight + 10 };
    } else {
      map.insets = { left: this.panel.offsetWidth, right: this.card.offsetWidth + 24, top: 0, bottom: 0 };
    }
  }

  look(ms = 500) {
    this.inset();
    const { from, map } = this;
    const across = journey.adventurer.range * 1.9;
    const room = Math.min(map.width - map.insets.left - map.insets.right, map.height - map.insets.top - map.insets.bottom);
    map.fly(from.x, from.y, Math.min(0.75, Math.max(0.24, room / across)), ms);
  }

  /** Make sure that the place in question is on the screen. */
  show() {
    const { map, place } = this;
    if (!place || !map.width) return;
    this.inset();
    const [x, y] = map.toScreen(place.x, place.y);
    const { left, right, top, bottom } = map.insets;
    const edge = narrow() ? 34 : 70;
    if (x > left + edge && x < map.width - right - edge && y > top + edge && y < map.height - bottom - edge) return;
    map.frame([[this.from.x, this.from.y], [place.x, place.y]], { ms: 450, most: map.scale, margin: edge + 10 });
  }

  toggleList(open = !this.panel.classList.contains('open')) {
    this.panel.classList.toggle('open', open);
    this.tools.querySelector('.list-toggle').setAttribute('aria-expanded', String(open));
    this.placeCursor();
  }

  // ---- what you know about a place ----

  drawCard(place) {
    if (!place) { swap(this.card, h('p', {}, 'There\'s nowhere you could get to from here.')); return; }
    const { land, sea } = this.waysTo(place);
    const isTown = Boolean(place.population);
    const errands = journey.errands.filter(errand => errand.to === place.name);
    const maybe = isTown && !journey.gateFound && journey.clues.length > 0 && suspects().length <= FEW && suspects().includes(place);
    swap(this.card,
      h('h2', {}, place.name),
      h('p.about', {}, isTown ? `${capitalize(place.kind)} of ${number(place.population)}.` : `${capitalize(place.description)}.`,
        isTown && (place.visits ? ` You were here ${when(place.visited)}.` : ' You\'ve never been.'),
        !isTown && place.cleared !== null && ' It\'s empty, for now.'),
      isTown && journey.gateFound && place.name === journey.gate && h('p.remark', {}, 'The gate is here.'),
      maybe && h('p.remark', {}, 'The gate could be here.'),
      errands.map(errand => h('p.remark', {}, describe(errand))),
      isTown && this.prices(place),
      h('div.ways', {},
        land && this.wayButton(land, 'By road', `${number(land.leagues)} leagues, ${days(land.days)}`),
        sea && this.wayButton(sea, 'By sea', `${number(sea.leagues)} leagues, ${days(sea.days)}, ${sea.working ? 'and you\'d work for your passage' : `${sea.fare} ${MONEY}`}`),
        !land && !sea && h('p.too-far', {}, place === this.from ? 'You\'re here.' : 'That\'s too far to go in one journey.')));
  }

  wayButton(way, label, note) {
    return h('button.way', { type: 'button', data: { by: way.bySea ? 'sea' : 'land' }, onclick: () => { this.takeWay(way.bySea); this.go(way); }, onpointerenter: event => event.pointerType === 'mouse' && this.takeWay(way.bySea), onfocus: () => this.takeWay(way.bySea) },
      icon(way.bySea ? 'ship' : 'boot'), h('span', {}, h('b', {}, label), h('span.note', {}, note)));
  }

  /** What things go for there, best business first. */
  prices(town) {
    const page = GOOD_KEYS.map(good => ({ good, ...known(town.name, good) })).filter(entry => entry.price);
    if (!page.length) return h('p.unknown', {}, 'You don\'t know what anything costs there.');
    const { adventurer } = journey;
    const { from } = this;
    const rate = adventurer.sellingRate();
    const rows = page.map(entry => {
      const here = from.population ? from.market.price(entry.good) : null;
      const has = adventurer.goods[entry.good];
      const could = from.population ? from.market.quantity(entry.good) > 0 : false;
      const gain = here === null || (!could && !has) ? null : Math.floor(entry.price * rate) - (has ? from.market.sellPrice(entry.good) : here);
      return { ...entry, has, gain, share: gain === null ? -9 : gain / entry.price };
    }).sort((a, b) => (b.good === this.good) - (a.good === this.good) || (b.has > 0 && b.gain > 0) - (a.has > 0 && a.gain > 0) || b.share - a.share).slice(0, narrow() ? 4 : 7);
    const oldest = page.reduce((a, b) => (a.age > b.age ? a : b));
    return h('table.known', {},
      h('thead', {}, h('tr', {}, h('th', { scope: 'col', colspan: 2 }, `Prices there, ${ago(oldest)}`), h('th', { scope: 'col' }, rows.some(row => row.gain !== null) && 'you\'d make'))),
      h('tbody', {}, rows.map(({ good, price, has, gain }) => h('tr', { class: has ? 'has' : '' },
        h('th', { scope: 'row' }, icon(good), capitalize(good), has > 0 && h('small', {}, `×${number(has)}`)),
        h('td', {}, number(price)),
        h('td.gain', { class: gain > 0 ? 'more' : 'less' }, gain === null ? '' : gain > 0 ? `+${number(gain)}` : gain < 0 ? `−${number(-gain)}` : '0')))));
  }

  // ---- keys ----

  focus() { if (this.options.length) this.buttons[this.selected].focus({ preventScroll: true }); }

  back() { this.finish(null); }

  key(event) {
    const { place } = this;
    switch (event.key) {
      case 'ArrowLeft': case 'ArrowRight': case 'a': case 'd': {
        const { land, sea } = place ? this.waysTo(place) : {};
        if (land && sea) { this.takeWay(!this.bySea); sound.play('move', { volume: 0.5 }); }
        return true;
      }
      case '+': case '=': this.map.zoom(1.35); return true;
      case '-': case '_': this.map.zoom(1 / 1.35); return true;
      case '0': this.look(); return true;
      default:
        if (event.key >= '1' && event.key <= '9') { if (this.options[event.key - 1]) this.select(event.key - 1); return true; }
        return super.key(event);
    }
  }
}

const when = day => { const ago = journey.day - day; return ago === 0 ? 'today' : ago === 1 ? 'yesterday' : `${ago} days ago`; };

/** The road goes by. Nothing to do here but watch it. */
export class OnTheRoad extends Interface {
  constructor(map, leg) {
    super();
    this.map = map;
    this.leg = leg;
    this.full = true;
    this.scene = null;
  }

  get kind() { return 'map-screen'; }

  build() {
    const { map, leg } = this;
    this.caption = h('p.road-caption', { 'aria-live': 'polite' });
    this.element = h('section.map-screen.travelling', { onpointerdown: () => { this.hurry = true; } }, map.canvas, this.caption);
    map.route = leg;
    map.trail = [];
    map.walker = leg.spot;
    map.insets = { left: 0, right: 0, top: 0, bottom: 40 };
    map.select(leg.to);
    this.tell();
    return this.element;
  }

  opened() { sound.music('road'); this.map.fit(); }

  tell(gone = this.leg.gone) {
    const { leg } = this;
    const left = Math.max(1, Math.round(leg.leagues * (1 - gone / leg.total)));
    swap(this.caption, rich(gone >= leg.total ? leg.to.name : `${number(left)} leagues to ${leg.to.name}`));
  }

  /** Go from here to there, along the path. */
  async walk(start, end, { first = false } = {}) {
    const { map, leg } = this;
    const { path } = leg;
    if (first) await map.frame(path, { ms: calm() ? 0 : 450, most: 0.85, margin: narrow() ? 60 : 130 });
    const length = end - start;
    if (calm()) { map.walker = along(path, end); map.trail = path; map.draw(); this.tell(end); await wait(350); return; }
    const pace = Math.min(1, 460 / leg.total) * (settings.brisk ? 0.42 : 1);
    const ms = Math.max(260, Math.min(2600, length * 3.6 * pace));
    const began = performance.now();
    let spent = 0;
    let last = began;
    await new Promise(resolve => {
      const step = now => {
        spent += (now - last) * (this.hurry ? 6 : 1);
        last = now;
        const t = Math.min(1, spent / ms);
        const gone = start + length * t;
        map.walker = along(path, gone);
        map.trail = trailTo(path, gone);
        map.draw();
        this.tell(gone);
        if (t < 1) requestAnimationFrame(step); else resolve();
      };
      requestAnimationFrame(step);
    });
  }

  key(event) { if (['Enter', ' ', 'Escape'].includes(event.key)) this.hurry = true; return true; }

  focus() {}
}

/** The part of a path that's behind you. */
function trailTo(path, gone) {
  const trail = [path[0]];
  let left = gone;
  for (let i = 1; i < path.length; i++) {
    const step = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
    if (left <= step) { trail.push(along(path, gone)); return trail; }
    trail.push(path[i]);
    left -= step;
  }
  return trail;
}
