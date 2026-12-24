import { GOODS, GOOD_KEYS, BIOME_PRICE } from './goods.js';
import { journey, luck } from '../state/state.js';
import { hashUnit } from '../utilities/random.js';
import { clamp } from '../utilities/noise.js';

const STAPLES = ['food', 'wheat', 'salt'];
const MADE = ['tools', 'cloth'];

/** What a town buys and sells. The town keeps the books; this reads them. */
export class Market {
  constructor(town) { this.town = town; }

  /** Asking price. A given day in a given town always has the same prices. */
  price(good, day = journey.day) {
    const { town } = this;
    const base = GOODS[good].price;
    const event = town.event && day >= town.event.from && day <= town.event.until ? town.event : null;
    const p = base * this.usual(good) * (1 + this.drift(good, day)) *
      (event ? event.goods[good] || 1 : 1) * Math.exp(this.pressure(good, day));
    return Math.max(1, Math.round(clamp(p, base * 0.3, base * 4)));
  }

  /** How this place always is about this good, relative to everywhere else. */
  usual(good) {
    const { town } = this;
    const i = GOOD_KEYS.indexOf(good);
    const size = Math.log10(town.population); // 1.4 for a hamlet, 5.4 for the metropolis
    let factor = BIOME_PRICE[good][town.biome];
    if (STAPLES.includes(good)) factor *= 0.86 + 0.055 * size;
    else if (MADE.includes(good)) factor *= 1.15 - 0.045 * size;
    else factor *= 0.88 + 0.04 * size;
    factor *= 0.89 + 0.22 * hashUnit(town.seed, i, 1);
    if (town.known === good) factor *= 0.82;
    if (town.lacks === good) factor *= 1.19;
    return factor;
  }

  /** Slow, aimless wandering. */
  drift(good, day) {
    const i = GOOD_KEYS.indexOf(good);
    const swing = good === 'rubies' ? 0.12 : good === 'relics' ? 0.22 : 0.16;
    const t = day / 13 + hashUnit(this.town.seed, i, 2) * 10;
    const step = Math.floor(t);
    const f = t - step;
    const a = hashUnit(this.town.seed, i, 3, step);
    const b = hashUnit(this.town.seed, i, 3, step + 1);
    return swing * 2 * (a + (b - a) * f * f * (3 - 2 * f) - 0.5);
  }

  /** What your own dealing has done to the price since. It wears off. */
  pressure(good, day) {
    const p = this.town.pressure[good];
    return p ? p.amount * Math.exp(-(day - p.day) / 14) : 0;
  }

  sellPrice(good) {
    const price = this.price(good);
    return Math.max(0, Math.min(price - 1, Math.floor(price * journey.adventurer.sellingRate())));
  }

  quantity(good) { return this.town.stock[good] || 0; }

  available(good) { return this.quantity(good) > 0; }

  get purse() { return this.town.purse; }

  /** Restock, a little for each day since anyone last looked. */
  refresh() {
    const { town } = this;
    const { day } = journey;
    const fresh = town.marketDay == null;
    const elapsed = fresh ? 60 : day - town.marketDay;
    if (!fresh && elapsed <= 0) return;
    const event = town.event && day <= town.event.until ? town.event : null;
    const recovery = 1 - Math.exp(-elapsed / 9);
    for (const good of GOOD_KEYS) {
      const ideal = this.idealStock(good) * (event ? event.supply[good] ?? 1 : 1) * luck.float(0.35, 1.45);
      const now = town.stock[good] || 0;
      const next = now + (ideal - now) * recovery;
      town.stock[good] = Math.floor(next) + (luck.chance(next - Math.floor(next)) ? 1 : 0);
    }
    const full = this.fullPurse();
    town.purse = Math.round(fresh ? full * luck.float(0.75, 1.15) : town.purse + (full - town.purse) * (1 - Math.exp(-elapsed / 8)));
    town.marketDay = day;
  }

  fullPurse() { return 45 * this.town.population ** 0.82 + 300; }

  idealStock(good) {
    const { town } = this;
    const { population } = town;
    const worth = good === 'rubies' ? 34 * population ** 0.6 : 60 + (STAPLES.includes(good) ? 3 : 20) * population ** 0.86;
    const plenty = clamp(this.usual(good) ** -1.6, 0.25, 3) * (town.known === good ? 1.5 : 1);
    return worth / GOODS[good].price * plenty;
  }

  /** Remember a trade, so the price moves tomorrow. */
  lean(good, amount) {
    const { town } = this;
    const { day } = journey;
    const depth = Math.max(4, this.idealStock(good) * 2.2 + this.fullPurse() / GOODS[good].price * 0.8);
    const already = this.pressure(good, day);
    // Today's price is today's price: dated tomorrow, so that it only counts from then.
    const waiting = town.leaning && town.leaning.day === day ? town.leaning : (town.leaning = { day, goods: {} });
    waiting.goods[good] = (waiting.goods[good] || 0) + amount / depth;
    waiting.before = { ...(waiting.before || {}), [good]: waiting.before?.[good] ?? already };
  }

  /** Called when the day turns. */
  static settleTrades(town) {
    if (!town.leaning) return;
    for (const [good, shift] of Object.entries(town.leaning.goods)) {
      town.pressure[good] = { amount: Number(clamp(town.leaning.before[good] + shift, -0.85, 0.7).toFixed(4)), day: town.leaning.day };
    }
    town.leaning = null;
  }

  prices(day) { return Object.fromEntries(GOOD_KEYS.map(good => [good, this.price(good, day)])); }
}
