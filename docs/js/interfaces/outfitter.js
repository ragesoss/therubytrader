import { Interface, theWindow } from './interface.js';
import { figure } from './figures.js';
import { icon } from './icons.js';
import { sound } from '../utilities/sound.js';
import { journey } from '../state/state.js';
import { save } from '../state/saves.js';
import { BIOMES } from '../concepts/biome.js';
import { KIT, LADDERS } from '../concepts/gear.js';
import { MONEY } from '../concepts/goods.js';
import { wares, buyGear, buyKit, hasOutfitter } from '../actions/town_actions.js';
import { capitalize, commaList, number, plural } from '../utilities/words.js';

export class AtOutfitter extends Interface {
  constructor(town) {
    super();
    this.town = town;
    this.scene = BIOMES[town.biome].scene;
    this.dark = true;
  }

  get kind() { return 'at-outfitter'; }

  build() {
    const element = super.build();
    const { gear, kit } = journey.adventurer;
    this.head(hasOutfitter(this.town) ? `You're at the outfitter's in ${this.town.name}.` : `You're in the general store in ${this.town.name}.`);
    const carried = Object.keys(KIT).filter(key => kit[key]).map(key => plural(kit[key], KIT[key].name, KIT[key].many));
    this.say(`You have ${commaList(['blade', 'armour', 'carrier'].map(slot => LADDERS[slot][gear[slot]].name))}${carried.length ? `, and ${commaList(carried)}` : ''}.`);
    this.ask(null);
    this.picture(figure('guildmaster'));
    this.setOptions();
    return element;
  }

  setOptions() {
    const { adventurer } = journey;
    const short = price => (adventurer.canAfford(price) ? null : `You'd need ${number(price - adventurer.money)} more ${MONEY}.`);
    const gear = hasOutfitter(this.town) ? wares(this.town) : [];
    this.offer([
      ...gear.map(item => ({
        key: item.key, icon: icon(item.key), label: `${capitalize(item.name)} — ${number(item.price)} ${MONEY}`,
        note: `${this.better(item)} ${item.about}`, unable: short(item.price) && `${this.better(item)} ${short(item.price)}`,
        run: () => this.settle(buyGear(item), item.slot === 'blade' ? 'sword' : 'chest')
      })),
      ...Object.entries(KIT).filter(([key]) => key !== 'snake_oil' || adventurer.kit.snake_oil > 0).map(([key, item]) => ({
        key, icon: icon(key), label: `${capitalize(/^[aeiou]/.test(item.name) ? 'an' : 'a')} ${item.name} — ${item.price} ${MONEY}`,
        note: `${item.about}${adventurer.kit[key] ? ` You have ${adventurer.kit[key]}.` : ''}`, unable: short(item.price),
        run: () => this.settle(buyKit(key), 'potion')
      })),
      { key: 'leave', label: 'Leave', run: () => { save(); this.finish({ go: 'town' }); } }
    ], { keep: true });
  }

  /** What you'd be getting for your money. */
  better(item) {
    const { adventurer } = journey;
    if (item.slot === 'blade') {
      const [least, most] = adventurer.damageRange;
      const more = item.hit - adventurer.blade;
      return `You'd hit for ${least + more} to ${most + more}, instead of ${least} to ${most}.`;
    }
    if (item.slot === 'armour') return `Takes ${item.soak} off every blow.`;
    return `Carries ${number(item.holds)}, instead of ${number(LADDERS.carrier[adventurer.gear.carrier].holds)}.`;
  }

  settle(result, noise) {
    if (result.success) sound.play(noise);
    this.say({ text: result.text, kind: result.success ? 'good' : 'bad' });
    theWindow.hud.update();
    this.setOptions();
    this.focus();
  }

  back() { save(); this.finish({ go: 'town' }); }
}
