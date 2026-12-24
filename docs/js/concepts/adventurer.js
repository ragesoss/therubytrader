import { GOODS, GOOD_KEYS, MONEY } from './goods.js';
import { SKILLS, MAX_SKILL, practiceFor } from './skills.js';
import { COMPANIONS } from './companions.js';
import { BLADES, ARMOURS, CARRIERS } from './gear.js';
import { number } from '../utilities/words.js';

export class Adventurer {
  constructor({ name, look, strongest }) {
    this.name = name;
    this.look = look;
    this.maxLife = 20;
    this.life = 20;
    this.money = 100;
    this.goods = Object.fromEntries(GOOD_KEYS.map(good => [good, 0]));
    this.paid = {};        // what each good cost you, on average
    this.experience = {};  // foes beaten, by kind
    this.skills = Object.fromEntries(SKILLS.map(skill => [skill, 1]));
    this.practice = Object.fromEntries(SKILLS.map(skill => [skill, 0]));
    this.skills[strongest] += 2;
    this.gear = { blade: 'knife', armour: 'coat', carrier: 'pack' };
    this.kit = { draught: 0, herring: 0, snake_oil: 0 };
    this.wonders = {};
    this.companions = [];
    this.suspicion = 0;
  }

  static revive(data) { return Object.assign(Object.create(Adventurer.prototype), data); }

  get status() {
    return `You have ${this.life} life. You have ${number(this.money)} ${MONEY}. Your pack weighs ${number(this.weight)}.`;
  }

  // ---- skills ----

  /** A party is as good as its best member. */
  skill(name) {
    return Math.max(this.skills[name], ...this.companions.map(key => COMPANIONS[key].skills[name]));
  }

  /** @returns {boolean} whether that was enough to improve */
  practise(skill, points) {
    if (this.skills[skill] >= MAX_SKILL) return false;
    this.practice[skill] += points;
    const needed = practiceFor(this.skills[skill]);
    if (this.practice[skill] < needed) return false;
    this.practice[skill] -= needed;
    this.skills[skill] += 1;
    return true;
  }

  has(wonder) { return Boolean(this.wonders[wonder]); }

  travelsWith(companion) { return this.companions.includes(companion); }

  // ---- life and limb ----

  heal(amount = Infinity) {
    const before = this.life;
    this.life = Math.min(this.maxLife, this.life + amount);
    return this.life - before;
  }

  hurt(amount) { this.life -= amount; }

  get alive() { return this.life > 0; }

  get armour() { return ARMOURS[this.gear.armour].soak + (this.has('thick_skin') ? 1 : 0); }

  get blade() { return BLADES[this.gear.blade].hit; }

  get damageRange() {
    const base = this.skill('swordfighting') + this.blade;
    return [base, base + 3];
  }

  /** 0 for a stranger, 1 after the first, 2 after ten, 3 after a hundred. */
  advantageVersus(foe) {
    const met = this.experience[foe];
    return met ? Math.floor(Math.log10(met) + 1e-9) + 1 : 0;
  }

  // ---- purse and pack ----

  canAfford(cost) { return this.money >= cost; }

  /** However you spend it, the bad penny turns up again. */
  pay(cost) {
    this.money -= cost;
    if (cost > 0 && this.has('bad_penny')) this.money += 1;
  }

  getPaid(amount) { this.money += amount; }

  sellingRate() {
    return Math.min(0.99, (100 - 10 + this.skill('streetwise') + (this.has('silver_tongue') ? 3 : 0)) / 100);
  }

  get weight() {
    let total = 0;
    for (const good of GOOD_KEYS) total += this.goods[good] * GOODS[good].weight;
    return total + (this.wonders.two_rabbits ? this.wonders.two_rabbits.count * 0.5 : 0);
  }

  get capacity() {
    return CARRIERS[this.gear.carrier].holds + (this.has('white_elephant') ? 350 : 0) + (this.travelsWith('ursus') ? 80 : 0);
  }

  get spareCapacity() { return Math.max(0, this.capacity - this.weight); }

  /** @param {number} cost what each one cost, or 0 if you came by it some other way */
  stow(good, n, cost = 0) {
    const had = this.goods[good];
    this.paid[good] = ((this.paid[good] || 0) * had + cost * n) / (had + n || 1);
    this.goods[good] = had + n;
  }

  unload(good, n) {
    const taken = Math.min(n, this.goods[good]);
    this.goods[good] -= taken;
    if (!this.goods[good]) delete this.paid[good];
    return taken;
  }

  /** Room for this many more. */
  roomFor(good) {
    const { weight } = GOODS[good];
    return weight ? Math.max(0, Math.floor(this.spareCapacity / weight + 1e-9)) : Infinity;
  }

  /** What it would all fetch, more or less. */
  get worth() {
    let total = this.money;
    for (const good of GOOD_KEYS) total += this.goods[good] * GOODS[good].price * 0.9;
    return Math.round(total);
  }

  // ---- the road ----

  /** How far you can go between towns, in leagues of easy going. */
  get range() {
    return 350 + 200 * this.skill('survival') + (this.has('gift_horse') ? 150 : 0);
  }

  get speed() {
    return (this.has('gift_horse') ? 1.25 : 1) * (this.travelsWith('cervus') ? 1.25 : 1);
  }
}
