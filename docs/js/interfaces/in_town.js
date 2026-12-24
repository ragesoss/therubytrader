import { Interface, plan, theWindow } from './interface.js';
import { sound } from '../utilities/sound.js';
import { journey, takeNews } from '../state/state.js';
import { settings, save } from '../state/saves.js';
import { BIOMES } from '../concepts/biome.js';
import { MONEY, count } from '../concepts/goods.js';
import { COMPANIONS } from '../concepts/companions.js';
import { questsShowing } from '../concepts/wonders.js';
import { RUBIES_NEEDED } from '../concepts/quests/ascend.js';
import { canProvide, payFor } from '../concepts/errands.js';
import { rest } from '../actions/inn_actions.js';
import { talk, hasOutfitter, lessonOffer } from '../actions/town_actions.js';
import { talkative } from '../concepts/rumours.js';

/** Finishes with where you've decided to go: 'market', 'travel' and so on. */
export class InTown extends Interface {
  /** @param greeting what to say first, if there's something worth saying */
  constructor(town, { greeting = null, arriving = false } = {}) {
    super();
    this.town = town;
    this.greeting = greeting;
    this.arriving = arriving;
    this.scene = BIOMES[town.biome].scene;
  }

  get kind() { return 'in-town'; }

  build() {
    const element = super.build();
    const { town } = this;
    this.head(`You're in ${town.description}.`);
    this.say(
      this.greeting,
      this.arriving && town.firstVisit && town.namesake,
      this.arriving && town.news && { text: town.news, kind: 'event' },
      ...takeNews(),
      this.arriving && this.hint()
    );
    if (!this.telling.children.length) this.say(town.news || town.namesake);
    this.ask('What will you do?');
    this.picture(plan(town));
    this.setOptions();
    return element;
  }

  opened() {
    super.opened();
    sound.music(this.town.isVillage ? 'road' : 'town');
  }

  hint() {
    if (!settings.hints) return null;
    if (journey.day === 1 && journey.path.length === 1) return { text: 'Prices differ from town to town. Buy something that\'s cheap here, and carry it somewhere it isn\'t.', kind: 'quiet' };
    return null;
  }

  setOptions(selected) {
    const { town } = this;
    const { adventurer } = journey;
    const quests = questsShowing('town', town);
    const lesson = lessonOffer(town);
    const errands = town.board?.errands.length || 0;
    const { guest } = town;
    const here = town.name === journey.gate;
    const go = (key, label, more = {}) => ({ key, label, run: () => this.finish({ go: key }), ...more });
    this.offer([
      here && journey.gateFound && adventurer.goods.rubies >= RUBIES_NEEDED && go('ascend', 'Use your hoard of rubies to ascend into immortality.', { lead: true }),
      here && !(journey.gateFound && adventurer.goods.rubies >= RUBIES_NEEDED) && go('gate', journey.gateFound ? 'Go back to the gate.' : 'See who\'s sitting by that old stone gate.', { lead: true }),
      ...quests.map(quest => ({ key: quest.key, label: quest.label, lead: true, run: () => this.finish({ go: 'quest', quest }) })),
      ...canProvide(town).map((errand, i) => ({ key: `errand${i}`, label: `Hand over the ${count(errand.good, errand.n)} they're waiting for`, note: `${errand.pay} ${MONEY}`, lead: true, sound: 'coins', run: () => this.tellMe(payFor(errand), 'good') })),
      go('market', 'Visit the market'),
      { key: 'inn', label: 'Rest at the inn', note: this.innNote(), run: () => this.rest() },
      { key: 'talk', label: 'Talk with the townsfolk', run: () => this.talk() },
      guest && go('guest', `Have a drink with ${COMPANIONS[guest.key].name}, the ${COMPANIONS[guest.key].trade}`),
      errands > 0 && go('board', `Read the notices (${errands})`),
      hasOutfitter(town) && go('outfitter', 'See what the outfitter has'),
      !hasOutfitter(town) && go('outfitter', 'Look in at the general store'),
      lesson && go('master', `Call on ${lesson.name}, the ${lesson.trade}`),
      go('travel', 'Travel on')
    ], { keep: true });
    if (selected) this.select(Math.max(0, this.options.findIndex(option => option.key === selected)), { quietly: true });
  }

  innNote() {
    const { adventurer } = journey;
    if (adventurer.life >= adventurer.maxLife) return `${this.town.inn} ${MONEY}. You feel fine, though.`;
    return `${this.town.inn} ${MONEY}, for one night and all your life back`;
  }

  tellMe(text, kind = '') {
    this.say({ text, kind }, ...takeNews());
    theWindow.hud.update();
    this.setOptions();
    this.focus();
  }

  rest() {
    const dayBefore = this.town.event;
    const result = rest(this.town);
    if (result.success) sound.play('heal', { volume: 0.6 });
    this.town.talks = Math.max(0, this.town.talks - 1);
    this.tellMe(result.text, result.success ? 'good' : '');
    if (this.town.event && this.town.event !== dayBefore) this.sayMore({ text: this.town.news, kind: 'event' });
    save();
  }

  talk() {
    const result = talk(this.town);
    if (!result.success) { this.tellMe(result.text, 'quiet'); return; }
    const { news } = result;
    sound.play(news.kind === 'clue' ? 'bell' : 'note', { volume: 0.5 });
    const more = this.town.talks < talkative(this.town);
    this.say({ text: news.text, kind: `news-${news.kind}` },
      news.kind === 'clue' && { text: news.left === 1 ? 'That leaves only one town it could be.' : `That leaves ${news.left} towns the gate could be in.`, kind: 'quiet' },
      ...takeNews());
    this.setOptions();
    this.ask(more ? 'They haven\'t finished.' : 'What will you do?');
    this.focus();
    save();
  }

  back() { this.select(this.options.length - 1); }
}
