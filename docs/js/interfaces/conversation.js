import { Interface, theWindow } from './interface.js';
import { figure } from './figures.js';
import { sound } from '../utilities/sound.js';
import { percent, days } from '../utilities/words.js';

/**
 * Plays a scene: something is said, you choose what to do about it, and then
 * you hear what came of it. Finishes with the outcome of whatever you chose.
 */
export class Conversation extends Interface {
  /** @param scene {{ text, choices?, portrait?, scene?, sound?, heading? }} */
  constructor(scene, { goOn = 'Continue' } = {}) {
    super();
    this.playing = scene;
    this.goOn = goOn;
    if (scene.scene) this.scene = scene.scene;
  }

  get kind() { return 'conversation'; }

  build() {
    const element = super.build();
    const { playing } = this;
    if (playing.heading) this.head(playing.heading); else this.heading.hidden = true;
    this.say(playing.text);
    this.ask(null);
    this.picture(playing.portrait && figure(playing.portrait));
    if (playing.choices?.length) this.offer(playing.choices.map((choice, i) => this.optionFor(choice, i)));
    else this.offer([{ label: this.goOn, run: () => this.finish({}) }]);
    return element;
  }

  opened() {
    super.opened();
    sound.play(this.playing.sound);
  }

  optionFor(choice, key) {
    const odds = choice.odds?.();
    return {
      key, label: choice.label, lead: choice.lead, unable: choice.needs?.() || null, note: choice.note || (odds ? `${percent(odds)} chance, going by your ${choice.skill}` : null),
      run: () => this.settle(choice.run())
    };
  }

  settle(outcome) {
    if (!outcome || outcome.ascend) { this.finish(outcome || {}); return; }
    sound.play(outcome.sound);
    if (outcome.good && !outcome.sound) sound.play('note', { volume: 0.5 });
    this.say({ text: outcome.text, kind: outcome.good ? 'good' : '' });
    if (outcome.days) this.sayMore({ text: `(That took ${days(outcome.days)}.)`, kind: 'quiet' });
    theWindow.hud.update();
    this.outcome = outcome;
    this.offer([{ label: outcome.fight ? 'Look out!' : this.goOn, run: () => this.finish(outcome) }]);
    this.focus();
  }

  /** Talk until there's nothing left to say. @returns the last outcome */
  static async play(scene, more) {
    for (;;) {
      const outcome = await theWindow.show(new Conversation(scene, more));
      if (!outcome.next) return outcome;
      scene = outcome.next();
    }
  }

  back() { if (this.outcome || !this.playing.choices?.length) this.finish(this.outcome || {}); }
}
