import { Interface, portrait, slipped, theWindow } from './interface.js';
import { h, swap, rich } from '../utilities/dom.js';
import { icon } from './icons.js';
import { sound } from '../utilities/sound.js';
import { journey, takeNews } from '../state/state.js';
import { save } from '../state/saves.js';
import { pricesFor, versusUsual } from '../state/ledger.js';
import { BIOMES } from '../concepts/biome.js';
import { GOODS, GOOD_KEYS, MONEY, isMany } from '../concepts/goods.js';
import { questsShowing } from '../concepts/wonders.js';
import { browse, buy, sell, sellRabbits, mostBuyable, mostSellable } from '../actions/market_actions.js';
import { townsInReach } from '../actions/travel_actions.js';
import { number, capitalize } from '../utilities/words.js';

const AMOUNTS = [[1, '1'], [10, '10'], [Infinity, 'Max']];

/** How a price compares with what's usual, in as few strokes as possible. */
export function trend(good, price) {
  const off = versusUsual(good, price);
  const size = Math.abs(off) < 0.08 ? 0 : Math.abs(off) < 0.3 ? 1 : 2;
  if (!size) return h('span.trend.usual', { title: 'About the usual price' }, '·');
  const word = `${Math.round(Math.abs(off) * 100)}% ${off < 0 ? 'under' : 'over'} the usual price`;
  return h(`span.trend.${off < 0 ? 'cheap' : 'dear'}`, { title: word, role: 'img', 'aria-label': word }, (off < 0 ? '▼' : '▲').repeat(size));
}

export class AtMarket extends Interface {
  constructor(town) {
    super();
    this.town = town;
    this.scene = BIOMES[town.biome].scene;
    this.dark = true;
    this.amount = 1;
    this.side = 'buy';
    this.traded = false;
  }

  get kind() { return 'at-market'; }

  build() {
    const { town } = this;
    browse(town);
    this.since = performance.now();
    this.heading = h('h1', { id: `${this.id}-heading` }, rich(`You're in the ${town.name} market.`));
    this.status = h('p.status', { role: 'status' }, town.news ? rich(town.news) : 'What would you like to buy, or sell?');
    this.leads = h('ol.options.leads');
    this.amounts = h('div.amounts', { role: 'radiogroup', 'aria-label': 'How many at a time' }, AMOUNTS.map(([n, label], i) =>
      h('button', { type: 'button', role: 'radio', title: `Key ${i + 1}`, onclick: () => this.setAmount(n) }, label)));
    this.purse = h('span.purse');
    this.body = h('tbody');
    this.table = h('table', { 'aria-labelledby': `${this.id}-heading` },
      h('thead', {}, h('tr', {}, h('th.good', { scope: 'col' }, 'Goods'), h('th.asks', { scope: 'col' }, 'They ask'), h('th.stock', { scope: 'col' }, 'For sale'), h('th.act', { scope: 'col' }, h('span.unseen', {}, 'Buy')),
        h('th.have', { scope: 'col' }, 'You have'), h('th.act', { scope: 'col' }, h('span.unseen', {}, 'Sell')), h('th.pays', { scope: 'col' }, 'They pay'))),
      this.body);
    this.leave = h('button.option.leave', { type: 'button', onclick: () => this.back(), onfocus: () => this.select(this.stops.length - 1, { quietly: true }) }, h('span.label', {}, 'Leave'));
    this.slip = h('aside.slip.paper', { 'aria-live': 'polite' });
    this.element = h('section.at-market', {},
      h('div.stall', {}, this.heading, this.status, this.leads,
        h('div.ledger.paper', {}, h('div.ledger-head', {}, h('label', {}, 'Buy and sell'), this.amounts, this.purse), this.table),
        this.leave),
      h('div.side', {}, this.slip, portrait('merchant')));
    this.fill();
    this.select(this.stops.findIndex(stop => stop.good), { quietly: true });
    this.setAmount(1, true);
    return this.element;
  }

  // ---- filling it in ----

  fill() {
    const { town } = this;
    const { adventurer } = journey;
    const rabbits = adventurer.wonders.two_rabbits;
    const leads = [
      ...questsShowing('market', town).map(quest => ({ label: quest.label, run: () => this.finish({ go: 'quest', quest }) })),
      rabbits && { label: `Sell the rabbits (${rabbits.count})`, run: () => { this.settle(sellRabbits(town)); this.fill(); } }
    ].filter(Boolean);
    swap(this.leads, leads.map((lead, i) => h('li', {}, h('button.option.lead', { type: 'button', onclick: () => { this.select(i, { quietly: true }); lead.run(); }, onfocus: () => this.select(i, { quietly: true }) }, h('span.label', {}, lead.label)))));
    this.leads.hidden = !leads.length;
    swap(this.body, GOOD_KEYS.map(good => this.row(good, leads.length)));
    this.stops = [
      ...leads.map((lead, i) => ({ element: this.leads.children[i].firstChild, run: lead.run })),
      ...GOOD_KEYS.map((good, i) => ({ element: this.body.children[i], good })),
      { element: this.leave, run: () => this.back() }
    ];
    this.drawPurse();
  }

  row(good, before) {
    const at = before + GOOD_KEYS.indexOf(good);
    const row = h('tr', { class: good === 'rubies' ? 'precious' : '', onclick: () => this.select(at, { quietly: true }) });
    this.fillRow(row, good);
    return row;
  }

  fillRow(row, good) {
    const { market } = this.town;
    const { adventurer } = journey;
    const price = market.price(good);
    const has = adventurer.goods[good];
    const stock = market.quantity(good);
    const canBuy = mostBuyable(this.town, good).most > 0;
    const canSell = mostSellable(this.town, good).most > 0;
    const button = (side, able) => h('button.trade', {
      type: 'button', tabindex: '-1', class: `${side}${able ? '' : ' unable'}`, 'aria-label': `${capitalize(side)} ${good}`,
      onclick: event => { event.stopPropagation(); if (slipped(event, this.since)) return; this.side = side; this.select(this.stops.findIndex(stop => stop.good === good), { quietly: true }); this.trade(); }
    }, capitalize(side));
    swap(row,
      h('th.good', { scope: 'row' }, icon(good), h('span', {}, capitalize(good)), GOODS[good].illegal && h('i.illegal', { title: 'The watch is looking for these' }, 'illegal')),
      h('td.asks', {}, trend(good, price), number(price)),
      h('td.stock', { class: stock ? '' : 'none' }, stock ? number(stock) : 'none'),
      h('td.act', {}, button('buy', canBuy)),
      h('td.have', { class: has ? '' : 'none' }, has ? number(has) : '–'),
      h('td.act', {}, button('sell', canSell)),
      h('td.pays', { class: has ? '' : 'none' }, number(market.sellPrice(good))));
  }

  drawPurse() {
    swap(this.purse, `They have ${number(this.town.market.purse)} ${MONEY} to spend.`);
  }

  setAmount(n, quietly = false) {
    this.amount = n;
    [...this.amounts.children].forEach((button, i) => button.setAttribute('aria-checked', String(AMOUNTS[i][0] === n)));
    if (!quietly) sound.play('move', { volume: 0.5 });
  }

  // ---- choosing ----

  select(i, { quietly = false } = {}) {
    if (!this.stops) return;
    const next = (i + this.stops.length) % this.stops.length;
    const moved = next !== this.selected;
    this.selected = next;
    this.stops.forEach((stop, n) => stop.element.classList.toggle('selected', n === next));
    const { good, element } = this.stops[next];
    if (good) { this.markSide(); this.drawSlip(good); }
    if (!quietly) {
      (good ? element.querySelector(`.trade.${this.side}`) : element).focus({ preventScroll: true });
      element.scrollIntoView({ block: 'nearest' });
      if (moved) sound.play('move', { volume: 0.4 });
    }
  }

  markSide() {
    for (const button of this.body.querySelectorAll('.trade')) button.classList.toggle('ready', button.closest('tr').classList.contains('selected') && button.classList.contains(this.side));
  }

  choose() {
    const stop = this.stops[this.selected];
    if (stop.good) this.trade(); else { sound.play('choose', { volume: 0.6 }); stop.run(); }
  }

  trade() {
    const { good } = this.stops[this.selected];
    const result = (this.side === 'buy' ? buy : sell)(this.town, good, this.amount);
    this.settle(result, good);
  }

  settle(result, good) {
    if (result.success) {
      this.traded = true;
      sound.play('coins', { volume: 0.55 });
    } else sound.play('miss1', { volume: 0.3 });
    const did = result.n && good ? `${this.side === 'buy' ? 'Bought' : 'Sold'} ${number(result.n)} for ${number(result.total)}. ` : '';
    const profit = this.side === 'sell' && result.n && result.profit > 0 ? ` That's ${number(result.profit)} more than you paid.` : '';
    swap(this.status, rich(`${did}${result.text.replace(/^Sold! /, '')}${profit}`));
    this.status.className = `status ${result.success ? 'good' : 'bad'}`;
    this.status.animate([{ opacity: 0.2 }, { opacity: 1 }], 220);
    for (const { text } of takeNews()) theWindow.toast(text, 'good');
    GOOD_KEYS.forEach((key, i) => this.fillRow(this.body.children[i], key));
    this.drawPurse();
    if (good) { this.markSide(); this.drawSlip(good); if (theWindow.root.classList.contains('by-key')) this.focus(); }
    theWindow.hud.update();
  }

  // ---- what you know ----

  drawSlip(good) {
    const { town } = this;
    const { adventurer } = journey;
    const price = town.market.price(good);
    const has = adventurer.goods[good];
    const rate = adventurer.sellingRate();
    this.near ||= new Map(townsInReach().map(entry => [entry.town.name, entry]));
    const elsewhere = pricesFor(good).filter(entry => entry.town !== town.name)
      .map(entry => ({ ...entry, gain: Math.floor(entry.price * rate) - (has && this.side === 'sell' ? town.market.sellPrice(good) : price), near: this.near.has(entry.town) }))
      .sort((a, b) => b.near - a.near || b.gain - a.gain);
    const listed = elsewhere.slice(0, 5);
    swap(this.slip,
      h('h2', {}, icon(good), capitalize(good)),
      h('p', {}, GOODS[good].about),
      h('p.usual', {}, `Usually ${number(GOODS[good].price)} ${MONEY}${GOODS[good].weight ? `, and ${isMany(good) ? 'they weigh' : 'it weighs'} ${GOODS[good].weight}` : ''}.`,
        has > 0 && adventurer.paid[good] > 0 && ` Yours cost you ${number(adventurer.paid[good])} each.`),
      listed.length
        ? h('table.elsewhere', {}, h('caption', {}, 'What it goes for elsewhere'), h('tbody', {}, listed.map(entry => h('tr', { class: entry.near ? '' : 'far' },
          h('th', { scope: 'row' }, entry.town),
          h('td.price', {}, number(entry.price)),
          h('td.gain', { class: entry.gain > 0 ? 'more' : 'less' }, `${entry.gain > 0 ? '+' : entry.gain < 0 ? '−' : ''}${number(Math.abs(entry.gain))}`),
          h('td.when', {}, ago(entry), !entry.near && h('span', {}, ', a long way off'))))))
        : h('p.unknown', {}, `You've no idea what ${isMany(good) ? 'they go' : 'it goes'} for anywhere else.`));
  }

  // ---- keys and so on ----

  focus() {
    const stop = this.stops[this.selected];
    const target = stop.good ? stop.element.querySelector(`.trade.${this.side}`) : stop.element;
    target.focus({ preventScroll: true });
  }

  opened() { sound.music('town'); }

  resized() {}

  back() { if (this.traded) save(); this.finish({ go: 'town' }); }

  key(event) {
    switch (event.key) {
      case '1': case '2': case '3': this.setAmount(AMOUNTS[event.key - 1][0]); return true;
      case 'ArrowLeft': case 'a': case 'b': case 'ArrowRight': case 'd': {
        this.side = ['ArrowRight', 'd'].includes(event.key) ? 'sell' : 'buy';
        this.select(this.selected);
        return true;
      }
      case 'Enter': case ' ':
        if (event.target.closest?.('.amounts')) return false;
        this.choose();
        return true;
      default: return super.key(event);
    }
  }
}

export function ago({ age, heard }) {
  const when = age === 0 ? 'today' : age === 1 ? 'yesterday' : `${age} days ago`;
  return heard ? `heard ${when}` : when;
}
