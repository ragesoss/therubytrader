import { journey, luck } from '../state/state.js';
import { GOODS, GOOD_KEYS, MONEY, count, be, isMany } from './goods.js';
import { SKILLS } from './skills.js';
import { KIT } from './gear.js';
import { gain } from './wonders.js';
import { nextClue } from './quests/ascend.js';
import { noteHearsay } from '../state/ledger.js';
import { clamp } from '../utilities/noise.js';
import { days } from '../utilities/words.js';

// Things that happen between towns. Each returns a scene to play: some text,
// a picture, and choices whose `run` says what came of it. An outcome can
// also cost time (`days`) or start a fight (`fight`).

const me = () => journey.adventurer;

/** Your chance at something, given how hard it is for somebody with that much skill. */
export const odds = (skill, difficulty) => clamp(0.5 + 0.1 * (me().skill(skill) - difficulty), 0.08, 0.95);

const attempt = (skill, difficulty) => {
  const won = luck.chance(odds(skill, difficulty));
  if (me().practise(skill, won ? 3 : 1)) journey.news.push({ text: `Your ${skill} is now ${me().skills[skill]}.`, kind: 'good' });
  return won;
};

const risky = (label, skill, difficulty, run) => ({ label, skill, odds: () => odds(skill, difficulty), run });

const pocketMoney = (least, most) => luck.between(least, most) + Math.round(Math.min(400, me().worth * 0.01) * luck.roll());

/** Lose a share of whatever you're carrying most of, by weight. */
function spill(share) {
  const heaviest = GOOD_KEYS.filter(good => me().goods[good] > 0 && GOODS[good].weight > 0)
    .sort((a, b) => me().goods[b] * GOODS[b].weight - me().goods[a] * GOODS[a].weight)[0];
  if (!heaviest) return null;
  const n = me().unload(heaviest, Math.max(1, Math.round(me().goods[heaviest] * share)));
  return count(heaviest, n);
}

const FORESTS = ['temperate_deciduous_forest', 'temperate_rain_forest', 'taiga', 'tropical_seasonal_forest', 'tropical_rain_forest'];
const COLD = ['snow', 'tundra', 'taiga', 'glacier', 'mountain'];
const OPEN = ['grassland', 'shrubland', 'temperate_desert', 'temperate_deciduous_forest', 'river', 'coast'];

export const ROAD_EVENTS = {
  peddler: { weight: 3, begin: () => ({
    portrait: 'snake_oil',
    text: 'A cart painted with eyes comes round the bend. "Friend!" says the man on top of it, to you or possibly to the snake. "You look like somebody who isn\'t feeling as well as they could be."',
    choices: [
      { label: `Buy a bottle of snake oil (${KIT.snake_oil.price} ${MONEY})`, needs: () => (me().canAfford(KIT.snake_oil.price) ? null : 'You can\'t afford it.'), run: () => {
        me().pay(KIT.snake_oil.price); me().kit.snake_oil += 1;
        return { sound: 'coins', text: '"Good for man or beast," he says. "Or snake." The snake looks doubtful.' };
      } },
      risky('Ask him, loudly, what\'s in it', 'streetwise', 3, () => {
        if (attempt('streetwise', 3)) {
          me().kit.draught += 1;
          return { good: true, sound: 'potion', text: 'He looks both ways, climbs down, and presses a real healing draught into your hand. "And we never met," he says.' };
        }
        return { text: '"Snake," he says, just as loudly, and offers to show you. You decide that you believe him.' };
      }),
      { label: 'Keep walking', run: () => ({ text: 'Behind you, the cart plays a small and hopeful tune.' }) }
    ]
  }) },

  fork: { weight: 3, begin: leg => ({
    scene: leg.scene,
    text: 'The road forks. One way is long and has a hedge. The other is marked SHORT CUT, on a sign that somebody has hung around the neck of a skeleton.',
    choices: [
      risky('Take the short cut', 'survival', 2, () => {
        if (attempt('survival', 2)) {
          const saved = leg.skip(0.3);
          return { good: true, text: `It really is a short cut${saved ? `, and it saves you ${saved === 1 ? 'a day' : days(saved)}` : ''}. You feel a little sorry for the skeleton, who must have been unlucky.` };
        }
        const loss = Math.min(me().life - 1, 3);
        me().hurt(loss);
        return { days: 1, text: `It is a very thorough introduction to brambles. By evening you are back at the skeleton, who seems to be smiling. You have lost a day, and ${loss} life.` };
      }),
      { label: 'Take the long way', run: () => ({ text: 'It\'s a nice hedge.' }) }
    ]
  }) },

  shrine: { weight: 2, begin: () => {
    const bowl = luck.between(9, 24);
    return {
      portrait: 'gargoyle',
      text: `There's a shrine by the road, to something with a lot of teeth. In front of it is a bowl, and in the bowl are ${bowl} ${MONEY}.`,
      choices: [
        { label: `Leave a ${MONEY}`, needs: () => (me().money > 0 ? null : 'You haven\'t got one.'), run: () => {
          me().pay(1);
          if (luck.chance(0.5)) { me().heal(); return { good: true, sound: 'heal', text: 'Nothing happens. A mile further on you notice that nothing hurts, either.' }; }
          return { sound: 'coins', text: 'You feel just the same, only better about it.' };
        } },
        { label: `Take the ${bowl} ${MONEY}`, run: () => {
          me().getPaid(bowl);
          return luck.chance(0.45)
            ? { fight: 'gargoyle', sound: 'coins', text: 'You have the money in your hand before you wonder how the statue could have been wearing a different expression.' }
            : { sound: 'coins', text: 'Nobody sees you. You check, several times, all the way to the next hill.' };
        } },
        { label: 'Nod politely, and pass', run: () => ({ text: 'You could swear that it nodded back.' }) }
      ]
    };
  } },

  camp: { weight: 3, begin: leg => ({
    scene: leg.scene,
    text: 'You find a camp with the fire still warm, a pot still on, and nobody in it.',
    choices: [
      risky('Go through their things, quietly', 'stealth', 2, () => {
        if (attempt('stealth', 2)) {
          const good = luck.weighted({ food: 3, cloth: 3, wine: 2, tools: 2, furs: 1.5, silver: 1.5 });
          const n = Math.max(1, Math.round(luck.float(40, 130) / GOODS[good].price));
          me().stow(good, n);
          return { good: true, sound: 'chest', text: `You find ${count(good, n)}, and leave the washing-up.` };
        }
        return { fight: luck.sample(['bandit', 'goblin', 'orc']), text: 'You are up to the elbow in somebody\'s bag when that somebody clears their throat.' };
      }),
      { label: 'Eat what\'s in the pot, and rest', run: () => {
        const healed = me().heal(6);
        return { good: true, sound: 'heal', text: healed ? `It wants salt. You feel better, all the same: ${healed} life better.` : 'It wants salt. You leave some.' };
      } },
      { label: 'Leave it alone', run: () => ({ text: 'You have the feeling that something in the trees is disappointed.' }) }
    ]
  }) },

  traveller: { weight: 3, begin: () => ({
    portrait: 'hermit',
    text: 'An old man is sitting on a milestone, holding his ankle. "I\'m sure it\'s nothing," he says, in the voice of a man who is sure that it\'s something.',
    choices: [
      { label: 'Give him a healing draught', needs: () => (me().kit.draught > 0 ? null : 'You don\'t have one.'), run: () => {
        me().kit.draught -= 1;
        const clue = nextClue();
        if (clue) return { good: true, sound: 'potion', text: `He drinks it, stands up, and does a sort of dance. "I'll tell you something nobody else will," he says. ${clue.text}` };
        const n = luck.between(40, 90);
        me().getPaid(n);
        return { good: true, sound: 'coins', text: `He drinks it, stands up, and does a sort of dance. Then he turns out to be quite rich, and gives you ${n} ${MONEY}.` };
      } },
      { label: 'Share your lunch (3 food)', needs: () => (me().goods.food >= 3 ? null : 'You don\'t have 3 food.'), run: () => {
        me().unload('food', 3);
        const { tip } = roadTip();
        return { good: true, text: `He eats like a much younger man, and tells you what he saw on the way here. ${tip}` };
      } },
      { label: 'Wish him a good day', run: () => ({ text: '"And you," he says, and it stays with you for hours.' }) }
    ]
  }) },

  flood: { weight: 4, biomes: ['river', 'marsh', 'grassland', 'lake', 'temperate_deciduous_forest', 'tropical_seasonal_forest', 'tropical_rain_forest'], begin: () => {
    const fare = pocketMoney(9, 18);
    return {
      scene: 'river',
      text: 'The bridge is out. You can see it from here: it\'s going down the river, turning slowly, with a duck on it.',
      choices: [
        risky('Wade across', 'survival', 3, () => {
          if (attempt('survival', 3)) return { good: true, sound: 'splash', text: 'It comes up to your chin, and no further. You arrive on the far side very clean.' };
          me().hurt(Math.min(me().life - 1, 3));
          const lost = spill(0.35);
          return { sound: 'splash', text: lost ? `The river is stronger than it looks. It keeps ${lost}, and 3 of your life.` : 'The river is stronger than it looks. It hits you with several rocks, and you lose 3 life.' };
        }),
        { label: `Pay the ferryman (${fare} ${MONEY})`, needs: () => (me().canAfford(fare) ? null : 'You can\'t afford it.'), run: () => {
          me().pay(fare);
          return { sound: 'coins', text: 'He asks if you want one way or return, and looks surprised when you say one way, but lets you off on the other side.' };
        } },
        { label: 'Wait for the water to go down (2 days)', run: () => ({ days: 2, text: 'You get to know the duck.' }) }
      ]
    };
  } },

  blizzard: { weight: 4, biomes: COLD, begin: () => ({
    scene: 'snow',
    text: 'The snow has been falling for some time before you realise that it is now falling sideways.',
    choices: [
      risky('Press on', 'survival', 3, () => {
        if (attempt('survival', 3)) return { good: true, text: 'You walk for hours with your eyes shut, since it makes no difference, and open them outside in the sunshine.' };
        const loss = Math.min(me().life - 1, luck.between(4, 7));
        me().hurt(loss);
        return { text: `At one point you follow some footprints, and they are yours. You lose ${loss} life to the cold.` };
      }),
      { label: 'Dig in and wait (1 day)', run: () => ({ days: 1, text: 'You make a small house out of snow, and by morning you have become attached to it.' }) }
    ]
  }) },

  sandstorm: { weight: 4, biomes: ['subtropical_desert', 'temperate_desert', 'wasteland'], begin: () => ({
    scene: 'desert',
    text: 'The horizon has gone brown and is getting closer.',
    choices: [
      risky('Press on', 'survival', 3, () => {
        if (attempt('survival', 3)) return { good: true, text: 'You come out of the other side polished to a shine.' };
        const loss = Math.min(me().life - 1, luck.between(3, 6));
        me().hurt(loss);
        return { text: `You eat roughly your own weight in sand. You lose ${loss} life, and some of your faith in maps.` };
      }),
      { label: 'Lie down behind your pack (1 day)', run: () => ({ days: 1, text: 'It goes over you like a very long cat. In the morning you dig yourself out.' }) }
    ]
  }) },

  bog: { weight: 4, biomes: ['marsh', 'tropical_rain_forest'], begin: () => ({
    scene: 'marsh',
    text: 'You had thought of it as a shallow sort of puddle. You are now in it up to the waist, and it has not finished.',
    choices: [
      risky('Struggle', 'survival', 4, () => {
        if (attempt('survival', 4)) return { good: true, sound: 'squishy', text: 'You remember that you aren\'t supposed to struggle, stop, and float out. The bog says something rude.' };
        const loss = Math.min(me().life - 1, luck.between(4, 7));
        me().hurt(loss);
        return { sound: 'squishy', text: `This is just what it wanted. By the time you find a root to pull on, you've lost ${loss} life and a good deal of dignity.` };
      }),
      { label: 'Throw off some of your load', needs: () => (GOOD_KEYS.some(good => me().goods[good] > 0 && GOODS[good].weight > 0) ? null : 'You have nothing to throw.'), run: () => {
        const lost = spill(0.4);
        return { sound: 'squishy', text: `You throw away ${lost}. It goes down like an anvil, and you come up like a cork.` };
      } }
    ]
  }) },

  mushrooms: { weight: 4, biomes: FORESTS, begin: leg => ({
    scene: leg.scene,
    text: 'There are mushrooms here, dozens of them. They are either the good ones, or the ones that look exactly like the good ones.',
    choices: [
      risky('Eat some', 'survival', 2, () => {
        if (attempt('survival', 2)) { const healed = me().heal(8); return { good: true, sound: 'heal', text: healed ? `They're the good ones. You get back ${healed} life, and fall asleep smiling.` : 'They\'re the good ones. Delicious.' }; }
        const loss = Math.min(me().life - 1, luck.between(3, 6));
        me().hurt(loss);
        return { days: luck.chance(0.4) ? 1 : 0, text: `You have a long and very moving conversation with a tree. You lose ${loss} life, and the tree's address.` };
      }),
      { label: 'Pick some to sell', run: () => {
        const n = luck.between(3, 8);
        me().stow('food', n);
        return { good: true, text: `You pick ${n} food. Somebody else can find out.` };
      } },
      { label: 'Leave them be', run: () => ({ text: 'Good decision, probably. You\'ll never know.' }) }
    ]
  }) },

  barter: { weight: 5, begin: () => {
    const mine = GOOD_KEYS.filter(good => good !== 'rubies' && me().goods[good] > 0);
    if (!mine.length) return null;
    const give = luck.sample(mine);
    const get = luck.sample(GOOD_KEYS.filter(good => good !== give && !['rubies', 'relics'].includes(good)));
    const most = me().goods[give] * GOODS[give].price;
    const value = Math.min(most, luck.float(0.4, 1) * most, 3000);
    const n = Math.max(1, Math.round(value / GOODS[give].price));
    const m = Math.max(1, Math.round(n * GOODS[give].price * luck.float(0.65, 1.7) / GOODS[get].price));
    return {
      portrait: luck.sample(['merchant', 'guildmaster']),
      text: `You meet another trader coming the other way, and you both pretend to be doing better than you are. "Tell you what," they say. "My ${count(get, m)} for your ${count(give, n)}."`,
      choices: [
        { label: `Swap ${count(give, n)} for ${count(get, m)}`,
          needs: () => (me().spareCapacity + n * GOODS[give].weight >= m * GOODS[get].weight ? null : 'You couldn\'t carry it.'),
          run: () => {
            const cost = (me().paid[give] || 0) * n / m;
            me().unload(give, n); me().stow(get, m, cost);
            me().practise('streetwise', 2);
            return { good: true, sound: 'coins', text: 'You shake on it, and walk away quickly in opposite directions, each sure that the other hasn\'t noticed.' };
          } },
        { label: 'Refuse', run: () => ({ text: '"Can\'t blame me for trying," they say. You can, and you do, for about a mile.' }) }
      ]
    };
  } },

  caravan: { weight: 4, biomes: [...OPEN, 'subtropical_desert', 'taiga', 'tundra'], begin: () => {
    const good = luck.sample(['cloth', 'salt', 'wine', 'furs', 'spice', 'silver', 'hide', 'tools'].filter(key => GOODS[key].price <= Math.max(60, me().money)));
    const price = Math.round(GOODS[good].price * luck.float(0.55, 0.78));
    const n = Math.min(me().roomFor(good), Math.floor(me().money / price), Math.ceil(luck.float(160, 900) / GOODS[good].price) + 1);
    if (!n || n < 1) return null;
    return {
      portrait: 'merchant',
      text: `You catch up with a caravan that has too ${isMany(good) ? 'many' : 'much'} ${good} and not enough camel. "${price} ${MONEY} each," says the leader, "and you'd be doing the camel a favour."`,
      choices: [
        { label: `Buy ${count(good, n)} (${price * n} ${MONEY})`, run: () => { me().pay(price * n); me().stow(good, n, price); return { good: true, sound: 'coins', text: 'The camel looks at you with something that, in a camel, passes for love.' }; } },
        ...(n > 2 ? [{ label: `Buy ${count(good, Math.ceil(n / 2))} (${price * Math.ceil(n / 2)} ${MONEY})`, run: () => { const h = Math.ceil(n / 2); me().pay(price * h); me().stow(good, h, price); return { good: true, sound: 'coins', text: 'The camel looks at you with cautious optimism.' }; } }] : []),
        { label: 'Wish them well', run: () => ({ text: 'The camel sighs.' }) }
      ]
    };
  } },

  last_straw: { weight: 1.5, once: true, biomes: ['subtropical_desert', 'temperate_desert', 'grassland'], begin: () => ({
    scene: 'desert', portrait: 'merchant',
    text: 'A camel is lying in the road under an enormous load of straw. Its owner is standing over it, holding one more.',
    choices: [
      { label: 'Offer to carry the straw', run: () => {
        me().stow('spice', 1);
        return { good: true, sound: 'chest', text: 'The camel gets up at once. The owner weeps, and presses some spice on you. You carry the straw for a while, to be polite. It doesn\'t weigh anything.' };
      } },
      { label: 'Say nothing', run: () => ({ text: 'You\'re a good way off when you hear it. It\'s a very small sound, really.' }) }
    ]
  }) },

  ruin: { weight: 4, biomes: ['wasteland', 'subtropical_desert', 'tropical_rain_forest', 'marsh', 'temperate_rain_forest', 'shrubland', 'coast'], begin: leg => ({
    scene: 'battlefield',
    text: 'Broken columns stick up out of the ground, like the last teeth of somebody important.',
    choices: [
      { label: 'Dig (1 day)', run: () => {
        const find = luck.weighted({ relic: 3, silver: 2.5, fight: 3.5, nothing: 2 });
        if (find === 'relic') { me().stow('relics', 1); return { days: 1, good: true, sound: 'chest', text: 'You dig up a relic: a small figure of somebody pointing at you. It\'s worth a lot, and it is quite illegal.' }; }
        if (find === 'silver') { const n = luck.between(1, 3); me().stow('silver', n); return { days: 1, good: true, sound: 'chest', text: `You dig up ${count('silver', n)}, and a sandal.` }; }
        if (find === 'fight') return { days: 1, fight: luck.sample(['skeleton', 'skeleton', 'ghost', leg.biome === 'marsh' ? 'zombie' : 'reaper']), text: 'Your spade hits something. It hits back.' };
        return { days: 1, text: 'You dig up a hole.' };
      } },
      { label: 'Look on their works, and move along', run: () => ({ text: 'You despair a little, for form\'s sake.' }) }
    ]
  }) },

  hermit: { weight: 2.5, biomes: [...COLD, ...FORESTS, 'subtropical_desert', 'marsh'], begin: () => {
    const weakest = SKILLS.slice().sort((a, b) => me().skills[a] - me().skills[b])[0];
    return {
      portrait: 'hermit',
      text: 'A hermit has a sign outside his cave: NO CALLERS. Underneath, in smaller letters: ONE QUESTION, IF YOU MUST.',
      choices: [
        { label: '"Where is the gate?"', run: () => {
          const clue = nextClue();
          return clue ? { good: true, sound: 'bell', text: `"Everyone asks that," he says. "I went and looked, once. I'll give you this much." ${clue.text}` }
            : { text: '"You know that better than I do," he says, and goes back inside.' };
        } },
        { label: `"How do I get better at ${weakest}?"`, run: () => {
          const up = me().practise(weakest, 18);
          return { good: true, sound: 'bell', text: `He talks until the stars come out. Most of it is about beans, but some of it is about ${weakest}.${up ? ` Your ${weakest} is now ${me().skills[weakest]}.` : ''}` };
        } },
        { label: '"Is there anything to eat?"', run: () => { me().stow('food', 6); me().heal(5); return { good: true, sound: 'heal', text: '"At last," he says, "a sensible one." There are beans. There are a great many beans. You take 6 food with you.' }; } }
      ]
    };
  } },

  cups: { weight: 3, biomes: OPEN, begin: () => {
    const stake = Math.max(5, Math.min(400, Math.round(me().money * 0.12)));
    if (me().money < 10) return null;
    return {
      portrait: 'youth',
      text: `A boy has three cups and a pea on an upturned barrel. "Find the pea," he says. "${stake} ${MONEY} says you can't."`,
      choices: [
        risky(`Bet ${stake} ${MONEY}`, 'streetwise', 3, () => {
          if (attempt('streetwise', 3)) { me().getPaid(stake); return { good: true, sound: 'coins', text: `You point at his sleeve. The pea is in his sleeve. He pays you ${stake} ${MONEY}, and looks at you with new respect.` }; }
          me().pay(stake);
          return { sound: 'miss1', text: 'It was under the one on the left. You were certain that it was under the one on the left. You had said the middle.' };
        }),
        { label: 'Walk on', run: () => ({ text: '"Wise," says the barrel, or somebody inside it.' }) }
      ]
    };
  } },

  signpost: { weight: 1.2, once: true, begin: leg => ({
    scene: leg.scene,
    text: 'You come to a signpost with four arms. All four of them say FLOSSVALE.',
    choices: [{ label: 'Think of home', run: () => { me().heal(4); return { good: true, text: 'You stand there for a bit, and then you go on. It helped, somehow.' }; } }]
  }) },

  minstrel: { weight: 2.5, biomes: OPEN, begin: () => ({
    portrait: 'minstrel',
    text: `A minstrel falls into step beside you and starts to sing about your deeds. They're somebody else's deeds, but the tune's good. "Five ${MONEY}," he says, "and I'll put your name in."`,
    choices: [
      { label: `Pay him 5 ${MONEY}`, needs: () => (me().canAfford(5) ? null : 'You can\'t afford it.'), run: () => {
        me().pay(5);
        const { tip } = roadTip();
        return { good: true, sound: 'coins', text: `It turns out that nothing rhymes with ${me().name}. He makes it up to you with news. ${tip}` };
      } },
      { label: 'Ask him to stop', run: () => ({ text: 'He puts that in the song, too.' }) }
    ]
  }) },

  bees: { weight: 3, biomes: [...FORESTS, 'shrubland', 'grassland'], begin: leg => ({
    scene: leg.scene,
    text: 'There\'s a hive in a hollow tree, dripping with honey. It\'s humming a tune that you don\'t quite like.',
    choices: [
      risky('Help yourself', 'stealth', 3, () => {
        if (attempt('stealth', 3)) { const n = luck.between(6, 12); me().stow('food', n); return { good: true, text: `You lift out ${n} food's worth of honeycomb, as gently as a thief at a christening.` }; }
        const loss = Math.min(me().life - 1, luck.between(2, 5));
        me().hurt(loss);
        return { sound: 'bite', text: `They follow you for a mile and a half. You lose ${loss} life, and find out what your nose looks like from the inside of your own eyes.` };
      }),
      { label: 'Mind your own beeswax', run: () => ({ text: 'The tune gets happier as you leave.' }) }
    ]
  }) },

  stars: { weight: 1.6, begin: leg => ({
    scene: leg.scene,
    text: luck.sample([
      'You can\'t sleep, so you count your money. Then you count the stars. There are more stars. There are not so many more as there used to be.',
      'You camp under a sky full of fireflies, or low stars. In the morning there\'s dew on everything, and you feel like a person again.',
      'You wake in the night and a fox is sitting on your pack, looking at you, as if it had been about to say something.'
    ]),
    choices: [{ label: 'Go back to sleep', run: () => { me().heal(3); return { text: 'You sleep like a log, which is to say, on several.' }; } }]
  }) },

  cry_wolf: { weight: 2, once: true, biomes: OPEN, begin: () => ({
    portrait: 'youth',
    text: '"Wolf!" shouts a boy, running down the hill towards you. "Wolf! Wolf!" An old woman, passing, tells you not to bother. "He does this," she says.',
    choices: [
      { label: 'Go and see', run: () => (luck.chance(0.55)
        ? { fight: 'wolf', text: 'There\'s a wolf. The boy looks more surprised than you do.' }
        : { text: 'There\'s no wolf. The boy laughs until he has to sit down. "You should have seen your face," he says.' }) },
      { label: 'Take the old woman\'s word for it', run: () => ({ text: 'You\'re over the next hill when the shouting stops. You tell yourself that he must have got bored.' }) }
    ]
  }) },

  sleeping_dog: { weight: 2, once: true, biomes: OPEN, begin: () => ({
    portrait: 'wolf',
    text: 'A dog the size of a pony is asleep across the road. Under its chin, just visible, is the corner of a purse.',
    choices: [
      risky('Go for the purse', 'stealth', 4, () => {
        if (attempt('stealth', 4)) { const n = pocketMoney(60, 120); me().getPaid(n); return { good: true, sound: 'coins', text: `You ease it out a hair at a time. The dog sighs, and puts a paw on your foot, and you stand there for two hours. ${n} ${MONEY}.` }; }
        return { fight: 'wolf', text: 'One eye opens. It isn\'t, now that you look at it, a dog.' };
      }),
      { label: 'Let it lie', run: () => ({ text: 'You go round by the field. It\'s what the saying says, after all.' }) }
    ]
  }) },

  toll: { weight: 3, biomes: ['river', 'mountain', 'taiga', 'temperate_rain_forest', 'grassland'], begin: () => {
    const toll = pocketMoney(15, 35);
    return {
      portrait: 'troll',
      text: `There's a bridge, and under it there's a troll, reading a very small book. "${toll} ${MONEY}," says the troll, not looking up. "Or a riddle. Or, you know. The other thing."`,
      choices: [
        { label: `Pay ${toll} ${MONEY}`, needs: () => (me().canAfford(toll) ? null : 'You can\'t afford it.'), run: () => { me().pay(toll); return { sound: 'coins', text: 'The troll gives you a receipt. The receipt says TROLL on it, and that\'s all it says.' }; } },
        risky('Ask for the riddle', 'streetwise', 4, () => {
          if (attempt('streetwise', 4)) return { good: true, sound: 'bell', text: '"What walks on four legs in the morning, two at noon, and three in the evening?" You say that it\'s a person. The troll writes that down. "I\'ve been stuck on that for ages," it says, and waves you across.' };
          return { fight: 'troll', text: '"What have I got in my pocket?" says the troll. That isn\'t a riddle, and you say so, which turns out to be the wrong answer.' };
        }),
        { label: 'Go the long way round (1 day)', run: () => ({ days: 1, text: '"Everyone\'s in such a hurry," you hear it say, turning a page.' }) }
      ]
    };
  } },

  glass_house: { weight: 1.2, once: true, biomes: OPEN, begin: () => ({
    portrait: 'duchess',
    text: 'You pass a house made all of glass. The lady inside opens a window, throws a stone at you, and closes it again.',
    choices: [
      { label: 'Throw it back', run: () => { const n = luck.between(20, 45); me().getPaid(n); return { sound: 'throw', text: `It makes a noise like the end of the world. In the wreckage you find ${n} ${MONEY}, and an invitation to somebody else's dinner.` }; } },
      { label: 'Rise above it', run: () => { me().practise('streetwise', 4); return { good: true, text: 'You bow. She looks ashamed, or it might be the angle of the glass.' }; } }
    ]
  }) },

  // ---- at sea ----

  storm: { sea: true, weight: 4, begin: () => {
    const cursed = me().has('albatross_cursed');
    return {
      scene: 'ocean', sound: 'splash',
      text: `The sky goes green, and then the sea does.${cursed ? ' The crew look at the thing around your neck.' : ''} The captain asks if you've done anything, lately, that you'd care to mention.`,
      choices: [
        risky('Help on deck', 'survival', cursed ? 6 : 3, () => {
          if (attempt('survival', cursed ? 6 : 3)) return { good: true, text: 'You pull ropes, whichever ropes you\'re told to. In the morning they let you have an egg.' };
          const loss = Math.min(me().life - 1, luck.between(3, 7));
          me().hurt(loss);
          return { sound: 'splash', text: `A wave the size of a church comes over the side, and takes ${loss} of your life with it.` };
        }),
        { label: 'Let them throw some cargo over', needs: () => (GOOD_KEYS.some(good => me().goods[good] > 0 && GOODS[good].weight > 0) ? null : 'You haven\'t any cargo.'), run: () => {
          const lost = spill(cursed ? 0.5 : 0.3);
          return { sound: 'splash', text: `Over goes ${lost}. The ship sits up like a dog that has been let off a lead.` };
        } }
      ]
    };
  } },

  becalmed: { sea: true, weight: 2, begin: () => ({
    scene: 'voyage',
    text: 'The wind drops, and doesn\'t come back for its things. The sea is as flat as a plate. Water, water everywhere, and so on.',
    choices: [
      { label: 'Wait (2 days)', run: () => ({ days: 2, text: 'You learn eleven knots, and the names of everybody\'s children.' }) },
      { label: 'Row (1 day, 3 life)', needs: () => (me().life > 3 ? null : 'You\'re in no state to.'), run: () => { me().hurt(3); return { days: 1, text: 'You row until you find some wind, and then you lie in the bottom of the boat and look at it.' }; } }
    ]
  }) },

  albatross: { sea: true, weight: 6, when: () => !me().has('albatross') && !me().has('albatross_cursed'), begin: () => ({
    scene: 'voyage',
    text: 'An albatross has been following the ship since dawn. The crew say it brings the wind. It looks at you with one round eye.',
    choices: [
      { label: 'Give it some food', needs: () => (me().goods.food > 0 ? null : 'You don\'t have any.'), run: () => {
        me().unload('food', 1);
        gain('albatross');
        return { good: true, sound: 'gryphon-hit', text: 'It takes the food out of your hand, very gently. After that, wherever you sail, it\'s there: a white speck, a long way up, bringing the wind.' };
      } },
      { label: 'Shoot it', run: () => {
        gain('albatross_cursed');
        return { sound: 'gryphon-die', text: 'You couldn\'t say why you did it. The wind drops at once. Nobody speaks. After a while they come and hang it around your neck.' };
      } },
      { label: 'Leave it be', run: () => ({ text: 'It leaves you be, too. It seems fair.' }) }
    ]
  }) },

  water_snakes: { sea: true, weight: 12, when: () => me().has('albatross_cursed'), begin: () => ({
    scene: 'ocean',
    text: 'You can\'t sleep, and the bird is heavy. Down in the moonlight, in the shadow of the ship, there are water-snakes: blue, and glossy green, and velvet black. Every track is a flash of golden fire.',
    choices: [
      { label: 'Watch them', run: () => {
        delete me().wonders.albatross_cursed;
        me().practise('survival', 12);
        return { good: true, sound: 'holy', text: 'Something in you gives way, and before you know it you\'ve blessed them. The albatross falls from your neck, and sinks like lead into the sea.' };
      } },
      { label: 'Try to hit one with an oar', run: () => ({ fight: 'sea_serpent', text: 'One of them was not small, only far away.' }) }
    ]
  }) },

  bottle: { sea: true, weight: 3, begin: () => ({
    scene: 'voyage',
    text: 'There\'s a bottle bobbing alongside, with a cork in it, and a piece of paper in it.',
    choices: [
      { label: 'Fish it out and read it', run: () => {
        const clue = luck.chance(0.6) ? nextClue() : null;
        if (clue) return { good: true, sound: 'bell', text: `It's a page out of somebody's diary. ${clue.text}` };
        const { tip } = roadTip();
        return luck.chance(0.75) ? { good: true, text: `It's a merchant's note, meant for his partner. ${tip}` } : { text: 'It says: PLEASE STOP THROWING BOTTLES IN THE SEA.' };
      } },
      { label: 'Throw it back', run: () => ({ sound: 'splash', text: 'It wasn\'t addressed to you.' }) }
    ]
  }) },

  shoal: { sea: true, weight: 3, begin: () => ({
    scene: 'voyage',
    text: 'The sea starts to boil, quite quietly, with small silver fish.',
    choices: [{ label: 'Lend a hand with the nets', run: () => { const n = luck.between(8, 20); me().stow('food', n); return { good: true, sound: 'splash', text: `Everybody gets a share. Yours is ${n} food. By evening you'd give anything for a carrot.` }; } }]
  }) },

  smugglers: { sea: true, weight: 3, begin: () => {
    const good = luck.sample(['relics', 'spice', 'wine']);
    const price = Math.round(GOODS[good].price * luck.float(0.5, 0.7));
    const n = Math.min(me().roomFor(good), Math.floor(me().money / price), luck.between(1, good === 'wine' ? 8 : 3));
    if (n < 1) return null;
    return {
      portrait: 'captain', scene: 'ocean',
      text: `A boat with no lights comes alongside. "Evening," says somebody. "You haven't seen us. But if you had, you'd have seen some ${good}. ${price} ${MONEY} each."`,
      choices: [
        { label: `Buy ${count(good, n)} (${price * n} ${MONEY})`, run: () => { me().pay(price * n); me().stow(good, n, price); return { good: true, sound: 'coins', text: '"Lovely doing business with nobody," says the voice, already fading.' }; } },
        { label: 'See nothing', run: () => ({ text: 'You look hard at the moon until they\'ve gone.' }) }
      ]
    };
  } }
};

/** News picked up on the road: a real price, from a real town. */
function roadTip() {
  const towns = Object.values(journey.towns);
  let best = null;
  for (let i = 0; i < 6; i++) {
    const town = luck.sample(towns);
    const good = luck.sample(GOOD_KEYS.filter(key => key !== 'relics'));
    const price = town.market.price(good);
    const surprise = Math.abs(Math.log(price / GOODS[good].price));
    if (!best || surprise > best.surprise) best = { town, good, price, surprise };
  }
  const { town, good, price } = best;
  noteHearsay(town, good, price);
  return { tip: `In ${town.name}, ${good} ${be(good)} going for ${price} ${MONEY}.` };
}

/** Pick something fitting to happen at this point on the way. */
export function happen(leg) {
  const table = {};
  for (const [key, event] of Object.entries(ROAD_EVENTS)) {
    if (Boolean(event.sea) !== leg.bySea) continue;
    if (event.biomes && !event.biomes.includes(leg.biome)) continue;
    if (event.once && journey.seen[key]) continue;
    if (journey.lately.includes(key)) continue;
    if (event.when && !event.when()) continue;
    table[key] = event.weight;
  }
  for (let i = 0; i < 4 && Object.keys(table).length; i++) {
    const key = luck.weighted(table);
    const scene = ROAD_EVENTS[key].begin(leg);
    if (scene) {
      journey.seen[key] = (journey.seen[key] || 0) + 1;
      journey.lately = [key, ...journey.lately].slice(0, 7);
      return { key, ...scene };
    }
    delete table[key];
  }
  return null;
}
