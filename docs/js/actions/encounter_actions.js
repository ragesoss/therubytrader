import { success, failure } from './action.js';
import { journey, luck, tell } from '../state/state.js';
import { FOES, isBoss } from '../concepts/foes.js';
import { GOODS, MONEY, count } from '../concepts/goods.js';
import { gain } from '../concepts/wonders.js';
import { clamp } from '../utilities/noise.js';
import { capitalize, commaList } from '../utilities/words.js';

const me = () => journey.adventurer;

// ---- The odds, which the player is allowed to know ----

/** Each foe of a kind you've beaten before is worth an extra try at hitting it. */
export function chanceToHit(foe) {
  const once = clamp(0.64 + 0.045 * (me().skill('swordfighting') - foe.skill) - FOES[foe.key].evade, 0.12, 0.95);
  return 1 - (1 - once) ** (1 + 0.7 * me().advantageVersus(foe.key));
}

/** Stealth is mostly a matter of not being where the claws are. */
export function chanceToBeHit(foe) {
  const once = clamp(0.92 * (0.8 + 0.1 * foe.skill) / (1 + me().skill('stealth')) ** 0.55, 0.08, 0.92);
  return once ** (1 + 0.6 * me().advantageVersus(foe.key));
}

export const chanceToRun = foe => clamp((1 - 1 / (1 + me().skill('stealth'))) * (FOES[foe.key].swift ? 0.82 : 1), 0.05, 0.95);

export const canParley = foe => ['folk', 'spirit'].includes(FOES[foe.key].kind) && !isBoss(foe.key);

export const chanceToParley = foe => clamp(0.28 + 0.07 * me().skill('streetwise') - 0.05 * (foe.skill - 2) + (me().has('silver_tongue') ? 0.22 : 0), 0.05, 0.95);

export const canFeed = foe => FOES[foe.key].kind === 'beast' && !isBoss(foe.key);

export const appetite = foe => (foe.maxLife > 11 ? 5 : 2);

export const chanceToFeed = foe => clamp(0.4 + 0.09 * me().skill('survival') - (foe.maxLife > 11 ? 0.1 : 0), 0.1, 0.95);

/** The least and most it can take off you in one blow. */
export function damageFrom(foe) {
  const [least, most] = FOES[foe.key].damage;
  return [Math.max(1, least + foe.skill - me().armour), Math.max(1, most + foe.skill - me().armour)];
}

/** How a sensible person would feel about this. */
export function prospects(foe) {
  const [least, most] = me().damageRange;
  const rounds = foe.life / (chanceToHit(foe) * (least + most) / 2);
  const [low, high] = damageFrom(foe);
  const share = rounds * chanceToBeHit(foe) * (low + high) / 2 / me().life;
  if (share < 0.22) return ['easy', 'You like your chances.'];
  if (share < 0.55) return ['fair', 'You could win this.'];
  if (share < 1) return ['risky', 'This could go either way.'];
  return ['deadly', 'You have a bad feeling about this.'];
}

// ---- One encounter, blow by blow ----

export class Fight {
  constructor(foe, { boss = false, noEscape = false } = {}) {
    this.foe = foe;
    this.kind = FOES[foe.key];
    this.round = 1;
    this.boss = boss;
    this.noEscape = noEscape;
    this.over = null; // 'won', 'away', 'peace' or 'dead'
    journey.tally.met = (journey.tally.met || 0) + 1;
  }

  /** Lynx gets a shot in first. */
  opening() {
    if (!me().travelsWith('lynx')) return null;
    const damage = Math.min(this.foe.life, luck.between(2, 5));
    this.foe.life -= damage;
    if (this.foe.life <= 0) return success(`Lynx looses an arrow before it has even seen you. ${this.win()}`, { hit: damage });
    return success(`Lynx looses an arrow, and hits for ${damage}.`, { hit: damage });
  }

  fight() {
    const text = [`Round ${this.round++}:`];
    const result = { hit: 0, hurt: 0 };
    if (luck.chance(chanceToHit(this.foe))) {
      result.hit = luck.between(...me().damageRange);
      this.foe.life -= result.hit;
      text.push(`You hit for ${result.hit}.`);
    } else {
      text.push('You missed.');
    }
    if (this.foe.life <= 0) {
      this.foe.life = 0;
      text.push(`You killed ${this.kind.the}!`);
      return success(text.join(' '), { ...result, aftermath: this.win() });
    }
    text.push(this.strikeBack(result, 'The enemy missed.'));
    return failure(text.join(' '), result);
  }

  run() {
    const round = this.round++;
    if (luck.chance(chanceToRun(this.foe))) {
      this.over = 'away';
      journey.tally.fled = (journey.tally.fled || 0) + 1;
      this.learn('stealth', 3);
      return success(`Round ${round}: You got away!`);
    }
    const result = { hit: 0, hurt: 0 };
    const [least, most] = damageFrom(this.foe);
    result.hurt = luck.between(least, most);
    this.wound(result);
    this.learn('stealth', 1);
    return failure(`Round ${round}: You can't get away! You were hit, and you lost ${result.hurt} life.${result.rescue || ''}`, result);
  }

  /** Offer something else to think about. Always works; costs a herring. */
  throwHerring() {
    me().kit.herring -= 1;
    this.over = 'away';
    return success(`You throw the red herring. ${capitalize(this.kind.the)} stops, looks at it, and starts to follow a completely different line of enquiry.`);
  }

  feed() {
    const round = this.round++;
    const portion = appetite(this.foe);
    const chance = chanceToFeed(this.foe);
    me().unload('food', portion);
    if (luck.chance(chance)) {
      this.over = 'peace';
      this.learn('survival', 4);
      return success(`Round ${round}: You throw it ${count('food', portion)}. ${capitalize(this.kind.the)} decides that you're not the interesting one, and lets you go.`);
    }
    const result = { hit: 0, hurt: 0 };
    return failure(`Round ${round}: It eats the food, and looks up for more. ${this.strikeBack(result, 'You step back just in time.')}`, result);
  }

  parley() {
    const round = this.round++;
    if (luck.chance(chanceToParley(this.foe))) {
      this.learn('streetwise', 3);
      const toll = Math.max(2, Math.round(Math.min(me().money * 0.07, 260) * luck.float(0.6, 1.3)));
      if (me().money < 4) {
        this.over = 'peace';
        return success(`Round ${round}: You turn out your pockets. ${capitalize(this.kind.the)} looks at what's in them, says something kind, and goes away.`);
      }
      this.toll = Math.min(toll, me().money);
      return success(`Round ${round}: ${capitalize(this.kind.the)} stops, and thinks it over. For ${this.toll} ${MONEY}, you can go on your way.`, { offer: this.toll });
    }
    const result = { hit: 0, hurt: 0 };
    return failure(`Round ${round}: ${capitalize(this.kind.the)} isn't in a listening mood. ${this.strikeBack(result, 'You duck.')}`, result);
  }

  payToll() {
    me().pay(this.toll);
    this.over = 'peace';
    return success(`You pay ${this.toll} ${MONEY}. ${capitalize(this.kind.the)} counts it, twice, and wishes you a pleasant journey.`);
  }

  drinkDraught() {
    me().kit.draught -= 1;
    const round = this.round++;
    const healed = me().heal(12);
    const result = { hit: 0, hurt: 0 };
    return success(`Round ${round}: You drink a healing draught, and get back ${healed} life. ${this.strikeBack(result, 'The enemy missed.')}`, { ...result, healed });
  }

  drinkSnakeOil() {
    me().kit.snake_oil -= 1;
    const round = this.round++;
    const result = { hit: 0, hurt: 0 };
    const effect = luck.weighted({ cures: 4, fumes: 2, nothing: 2.5, worse: 1.5 });
    if (effect === 'fumes') {
      this.over = 'away';
      return success(`Round ${round}: You pull the cork out of the snake oil. ${capitalize(this.kind.the)} smells it, says something in a language that you don't know, and leaves.`);
    }
    let text = 'You drink the snake oil. Nothing happens.';
    if (effect === 'cures') { result.healed = me().heal(18); text = `You drink the snake oil. It works! Nobody is more surprised than you. You get back ${result.healed} life.`; }
    if (effect === 'worse') { const loss = Math.min(me().life - 1, 3); me().hurt(loss); text = `You drink the snake oil. You lose ${loss} life, and can taste Tuesday.`; }
    return success(`Round ${round}: ${text} ${this.strikeBack(result, 'The enemy missed.')}`, result);
  }

  // ----

  strikeBack(result, missed) {
    if (!luck.chance(chanceToBeHit(this.foe))) return missed;
    result.hurt = luck.between(...damageFrom(this.foe));
    this.wound(result);
    if (this.kind.drains) this.foe.life = Math.min(this.foe.maxLife, this.foe.life + Math.ceil(result.hurt / 2));
    return `The enemy hit you for ${result.hurt}.${result.rescue || ''}`;
  }

  /** Take the blow, and see if anybody has a life to spare. */
  wound(result) {
    me().hurt(result.hurt);
    if (me().alive) return;
    const { cat } = me().wonders;
    if (cat && cat.lives > 0) {
      cat.lives -= 1;
      me().life = Math.ceil(me().maxLife / 2);
      result.rescue = ` That should have been the end of you. The cat gives you one of its lives, and a look.${cat.lives ? '' : ' It won\'t do that again.'}`;
      return;
    }
    me().life = 0;
    this.over = 'dead';
  }

  /** Loot the body, learn what you can, and say so. */
  win() {
    this.over = 'won';
    const { foe, kind } = this;
    const hero = me();
    const text = [];
    const found = [];
    if (foe.copper) { hero.getPaid(foe.copper); found.push(`${foe.copper} ${MONEY}`); }
    for (const [good, n] of Object.entries(foe.loot)) {
      const kept = Math.min(n, hero.roomFor(good));
      if (kept > 0) { hero.stow(good, kept); found.push(count(good, kept)); }
    }
    const body = kind.boss ? `You defeated ${kind.the}!` : `You defeated ${kind.the}!`;
    text.push(found.length ? `${body} Your foe had ${commaList(found)}.` : `${body} Your foe had nothing at all.`);
    const before = hero.advantageVersus(foe.key);
    hero.experience[foe.key] = (hero.experience[foe.key] || 0) + 1;
    journey.tally.slain = (journey.tally.slain || 0) + 1;
    if (hero.experience[foe.key] === 1) {
      const tougher = isBoss(foe.key) ? 2 : 1;
      hero.maxLife += tougher;
      hero.heal(tougher);
      text.push(`You've never beaten one of those before. It has toughened you up: ${tougher === 1 ? 'one more' : `${tougher} more`} life.`);
    } else if (hero.advantageVersus(foe.key) > before) {
      text.push(`You're getting to know their tricks.`);
    }
    this.learn('swordfighting', 2 + foe.skill);
    const bounty = journey.errands.find(errand => errand.type === 'bounty' && !errand.done && errand.foe === foe.key && errand === this.bounty);
    if (bounty) { bounty.done = true; text.push(`That was the one they were worried about in ${bounty.to}.`); }
    if (foe.key === 'sheep' && !hero.has('sheeps_clothing')) {
      gain('sheeps_clothing');
      text.push('It wasn\'t a sheep. But the clothing fits you, too.');
    }
    if (foe.key === 'skeleton' && !hero.has('skeleton_key') && hero.experience.skeleton >= 2 && luck.chance(0.3)) {
      gain('skeleton_key');
      text.push('One of its fingers is a key.');
    }
    if (foe.key === 'yellowjacket') hero.suspicion += 4;
    return text.join(' ');
  }

  learn(skill, points) {
    if (me().practise(skill, points)) tell(`Your ${skill} is now ${me().skills[skill]}.`, 'good');
  }
}

export const lootValue = foe => foe.copper + Object.entries(foe.loot).reduce((sum, [good, n]) => sum + GOODS[good].price * n, 0);
