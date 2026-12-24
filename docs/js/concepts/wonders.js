import { journey, luck } from '../state/state.js';
import { MONEY, GOODS } from './goods.js';
import { BLADES } from './gear.js';
import { passDays } from '../state/calendar.js';

// Rare and wondrous things, each of them exactly what it says it is. It began
// with a bad penny, which always comes back.

export const WONDERS = {
  bad_penny: { name: 'The Bad Penny', about: 'However you spend it, it turns up again. A copper comes back to you after every purchase.' },
  white_elephant: { name: 'A White Elephant', about: 'A gift from a duchess. It carries 350 of weight, eats three wheat a day (or six copper, in protest), and cannot be given back.' },
  gift_horse: { name: 'A Gift Horse', about: 'You didn\'t look it in the mouth. You can travel 150 leagues further, and a quarter faster.' },
  cat: { name: 'The Cat from the Bag', about: 'It has nine lives and is prepared to lend you two.' },
  golden_goose: { name: 'The Golden Goose', about: 'Lays an egg about once a week. You have promised yourself not to wonder what\'s inside.' },
  little_bird: { name: 'A Little Bird', about: 'Tells you things. Mostly prices, from a town near wherever you are.' },
  grain_of_salt: { name: 'A Grain of Salt', about: 'Take rumours with it. The false ones taste wrong.' },
  skeleton_key: { name: 'A Skeleton Key', about: 'It\'s a finger bone. It opens any lock, by pointing at it.' },
  silver_tongue: { name: 'A Silver Tongue', about: 'It isn\'t yours, but it talks for you. You keep three more coppers in every hundred, and foes will hear you out.' },
  thick_skin: { name: 'Thick Skin', about: 'Every blow hurts one less. So do reviews.' },
  sheeps_clothing: { name: 'Sheep\'s Clothing', about: 'Beasts look straight past you. A few of them look twice.' },
  two_rabbits: { name: 'Two Rabbits', about: 'You had two.' },
  bakers_dozen: { name: 'The Baker\'s Favour', about: 'A dozen is thirteen. Buy twelve of anything humble and the next is free.' },
  stone_sword: { name: 'The Sword from the Stone', about: 'You pulled it out. There was a crowd. It was the best afternoon of your life so far.' },
  boots: { name: 'Seven-League Boots', about: 'They make every journey seven leagues shorter. Seven. You did ask.' },
  albatross: { name: 'An Albatross', about: 'It follows your ship. While it does, the wind is always behind you.' },
  albatross_cursed: { name: 'The Albatross, Around Your Neck', about: 'You shot it. Nothing goes well at sea now, and your companions won\'t meet your eye. You could try being kinder to snakes.' }
};

export const WONDER_KEYS = Object.keys(WONDERS).filter(key => key !== 'albatross_cursed');

export function gain(key, details = true) {
  journey.adventurer.wonders[key] = details;
  delete journey.quests[key];
  if (WONDER_KEYS.includes(key)) journey.tally.wonders = (journey.tally.wonders || 0) + 1;
}

/** The chance has gone, here. It may come up again somewhere else. */
function moveOn(key) {
  const quest = journey.quests[key];
  const towns = Object.values(journey.towns).filter(town => town.name !== quest.place && QUESTS[key].suits(town));
  if (towns.length) quest.place = luck.sample(towns).name;
  quest.showing = false;
  quest.heard = false;
  quest.met = false;
}

const rubies = () => journey.adventurer.goods.rubies;

// Each of these waits in one town. `chance` is how often it shows itself on a
// visit; hearing a rumour about it, or having been before, makes sure of it.
// `open` is what you see on the menu, `begin` what happens when you go over, and
// `note` what you write down if you'll have to come back.
export const QUESTS = {
  bad_penny: {
    where: 'market', chance: 0.25, suits: () => true,
    open: 'Talk with a man who whispers that he has a "bad penny".',
    rumour: place => `"There's a man in the ${place} market whispering about a penny," says the barber. "Don't. Well. Don't, unless you've the rubies."`,
    note: place => `A man in the ${place} market wants two rubies for a bad penny.`,
    begin: () => (rubies() >= 2 ? {
      portrait: 'snake_oil',
      text: 'You follow the man to an alley, and he makes you an offer: two rubies for the (allegedly) rare and wondrous "Bad Penny".',
      choices: [
        { label: 'Give him two rubies', run: () => {
          journey.adventurer.unload('rubies', 2);
          gain('bad_penny');
          return { good: true, sound: 'coins', text: `You hand over the rubies for the coin. It looks like nothing more than a scratched and dirty ${MONEY}.` };
        } },
        { label: 'Decline the offer and move on', run: () => ({ text: 'You move on, and when you turn back, the man is gone.' }) }
      ]
    } : {
      portrait: 'snake_oil',
      text: 'You follow the man to an alley, and he makes you an offer: two rubies for the (allegedly) rare and wondrous "Bad Penny". Unfortunately, you don\'t have the rubies, so you move on.'
    })
  },

  white_elephant: {
    where: 'town', chance: 0.4, suits: town => town.population > 500, ready: () => journey.adventurer.worth > 1200,
    open: 'Accept an invitation from the duchess.',
    rumour: place => `The duchess in ${place} is looking for someone deserving. "She's got something she'd like to give them," you hear, "and she's been trying for years."`,
    begin: () => ({
      portrait: 'duchess',
      text: 'The duchess has heard so much about you. She feels that you, of all people, should have her white elephant. It is a rare honour. There is a brass band. The elephant looks at you with great sympathy.',
      choices: [
        { label: 'Thank her', run: () => (gain('white_elephant'), { good: true, sound: 'horn', text: 'You now own a white elephant. It can carry a great deal, and as you lead it out of the gate you hear the whole palace breathe out.' }) },
        { label: 'Politely refuse', run: () => (gain('white_elephant'), { sound: 'horn', text: 'You explain that you couldn\'t possibly. The duchess explains that you couldn\'t possibly not. You now own a white elephant.' }) }
      ]
    })
  },

  gift_horse: {
    where: 'town', chance: 0.35, suits: town => !['marsh', 'mountain', 'snow', 'glacier'].includes(town.biome),
    open: 'Talk to the stranger holding a fine black horse.',
    rumour: place => `"Someone's giving away a horse in ${place}," says a groom. "For nothing. There must be something wrong with it. I'd want to look it over."`,
    begin: () => ({
      portrait: 'black_horse',
      text: 'The stranger holds out the reins. "Yours," he says. "No charge. It\'s a gift." The horse is magnificent. There must be a catch.',
      choices: [
        { label: 'Say thank you, and take the reins', run: () => (gain('gift_horse'), { good: true, sound: 'hooves', text: 'There isn\'t a catch. It\'s just a very good horse.' }) },
        { label: 'Look the horse in the mouth', run: () => (moveOn('gift_horse'), { sound: 'hooves', text: 'It has excellent teeth. The stranger watches you count them. "Well," he says, "really," and rides away on it.' }) }
      ]
    })
  },

  cat: {
    where: 'market', chance: 0.4, suits: town => town.population < 3000,
    open: 'Talk to the boy selling a pig in a bag.',
    rumour: place => `"My cousin bought a pig in a bag in ${place}," says a man with scratches on his face. He won't say anything else about it.`,
    note: place => `A boy in ${place} has a pig in a bag, for 40 ${MONEY}. The pig said "meow".`,
    begin: () => {
      const { adventurer } = journey;
      const price = 40;
      return {
        portrait: 'youth',
        text: `"It's a pig," says the boy. "Best quality. ${price} ${MONEY}." The bag moves in a way you wouldn't have expected of a pig.`,
        choices: [
          { label: `Buy the pig in the bag (${price} ${MONEY})`, needs: () => (adventurer.canAfford(price) ? null : 'You can\'t afford it.'), run: () => {
            adventurer.pay(price);
            gain('cat', { lives: 2 });
            return { good: true, sound: 'coins', text: 'You wait until you\'re out of sight to untie the bag. It isn\'t a pig. It\'s a cat, and after some thought it decides to keep you.' };
          } },
          { label: 'Ask to look in the bag', run: () => (moveOn('cat'), { sound: 'claws', text: 'You untie the string, and let the cat out of the bag. The boy goes one way, the cat goes the other, and you are left holding the bag.' }) },
          { label: 'Leave it', run: () => ({ text: '"Suit yourself," says the boy. "Meow," says the pig.' }) }
        ]
      };
    }
  },

  golden_goose: {
    where: 'town', chance: 0.35, suits: town => town.population <= 800,
    open: 'Talk to the farmer with a goose under one arm.',
    rumour: place => `They say there's a farmer near ${place} who hasn't done a day's work in years. "Just sits there looking at the goose."`,
    note: place => `A farmer in ${place} will part with a goose for 480 ${MONEY}, if you take it away soon.`,
    begin: () => {
      const { adventurer } = journey;
      const price = 480;
      return {
        portrait: 'peasant',
        text: `"I'd be sorry to see her go," says the farmer, "but I can't sleep for wondering what's inside her. Take her away, before I find out. ${price} ${MONEY}."`,
        choices: [
          { label: `Buy the goose (${price} ${MONEY})`, needs: () => (adventurer.canAfford(price) ? null : 'You can\'t afford it.'), run: () => {
            adventurer.pay(price);
            gain('golden_goose', { next: journey.day + 4 });
            return { good: true, sound: 'coins', text: 'The goose settles on top of your pack as if it had always meant to. Something under it goes clunk.' };
          } },
          { label: 'Leave the farmer to it', run: () => ({ text: 'You leave the two of them looking at each other.' }) }
        ]
      };
    }
  },

  little_bird: {
    where: 'market', chance: 0.4, suits: town => ['tropical_rain_forest', 'tropical_seasonal_forest', 'temperate_deciduous_forest', 'temperate_rain_forest', 'river'].includes(town.biome),
    open: 'Listen to the bird seller\'s smallest bird.',
    rumour: place => `"A little bird told me," says the washerwoman, and it turns out that she means it. "From ${place}. There's a woman there sells them."`,
    note: place => `The bird seller in ${place} wants 150 ${MONEY} for the smallest bird, and some peace.`,
    begin: () => {
      const { adventurer } = journey;
      const price = 150;
      return {
        portrait: 'bird_seller',
        text: `"Not that one," says the bird seller. "That one never stops. Prices, scandals, who's hoarding salt. I haven't slept since spring. ${price} ${MONEY} and it's yours."`,
        choices: [
          { label: `Buy the little bird (${price} ${MONEY})`, needs: () => (adventurer.canAfford(price) ? null : 'You can\'t afford it.'), run: () => {
            adventurer.pay(price);
            gain('little_bird');
            return { good: true, sound: 'choose', text: 'It hops onto your shoulder, leans in to your ear, and tells you what the bird seller paid for it.' };
          } },
          { label: 'Let the bird seller suffer', run: () => ({ text: 'Behind you, a tiny voice remarks on your boots.' }) }
        ]
      };
    }
  },

  silver_tongue: {
    where: 'town', chance: 0.35, suits: town => town.population > 1500,
    open: 'Call on a retired orator.',
    rumour: place => `They say the great orator of ${place} hasn't said a word in ten years. "Had a silver tongue, she did. Keeps it in a case now."`,
    note: place => `The orator in ${place} will swap her silver tongue for 6 silver.`,
    begin: () => {
      const { adventurer } = journey;
      const price = 6;
      return {
        portrait: 'whisperer',
        text: `The orator opens a velvet case. Inside is a tongue, in silver. She writes on a slate: IT WON ME EVERY ARGUMENT I EVER HAD. I MISS LOSING. ${price} SILVER.`,
        choices: [
          { label: `Give her ${price} silver`, needs: () => (adventurer.goods.silver >= price ? null : `You don't have ${price} silver.`), run: () => {
            adventurer.unload('silver', price);
            gain('silver_tongue');
            return { good: true, sound: 'coins', text: 'You put it in your pocket. "What a lovely home you have," it says, at once, in your voice. The orator closes her eyes and smiles.' };
          } },
          { label: 'Decline', run: () => ({ text: 'You try to think of a graceful way to refuse, and can\'t, which rather makes her point.' }) }
        ]
      };
    }
  },

  thick_skin: {
    where: 'town', chance: 0.35, suits: town => GOODS.hide.cheap.includes(town.biome),
    open: 'Ask the tanner why he\'s shaking his head at you.',
    rumour: place => `"You want a thicker skin, you do," someone tells you. "There's a tanner in ${place} who does them."`,
    note: place => `The tanner in ${place} could give you a thicker skin. It takes 12 hides, and a week.`,
    begin: () => {
      const { adventurer } = journey;
      const hides = 12;
      return {
        portrait: 'tanner',
        text: `"Too thin-skinned," says the tanner, pinching your arm. "I can see right through you. Bring me ${hides} hides and give me a week, and we'll see what we can do."`,
        choices: [
          { label: `Hand over ${hides} hides, and stay a week`, needs: () => (adventurer.goods.hide >= hides ? null : `You don't have ${hides} hides.`), run: () => {
            adventurer.unload('hide', hides);
            passDays(7);
            gain('thick_skin');
            return { good: true, sound: 'chest', text: 'You would rather not talk about the week. But on the last day the tanner calls you several names, and you find you don\'t mind.' };
          } },
          { label: 'Take offence', run: () => ({ text: '"See?" says the tanner. "That\'s just what I mean."' }) }
        ]
      };
    }
  },

  two_rabbits: {
    where: 'market', chance: 0.4, suits: town => ['grassland', 'shrubland', 'temperate_deciduous_forest', 'river', 'temperate_desert'].includes(town.biome),
    open: 'Look at the two rabbits in a basket.',
    rumour: place => `"Don't mention rabbits to them in ${place}," you're told. "They've only just got it down to two."`,
    note: place => `There are two rabbits for sale in ${place}, for 2 ${MONEY}. There were two when you left.`,
    begin: () => ({
      portrait: 'merchant',
      text: `"Two rabbits," says the stallholder. "Two ${MONEY}. Just the two." He seems in a hurry. "Definitely, at the moment, two."`,
      choices: [
        { label: `Buy two rabbits (2 ${MONEY})`, needs: () => (journey.adventurer.canAfford(2) ? null : 'You can\'t afford them.'), run: () => {
          journey.adventurer.pay(2);
          gain('two_rabbits', { count: 2, next: journey.day + 7 });
          return { good: true, sound: 'coins', text: 'They\'re very soft. What harm can it do?' };
        } },
        { label: 'Leave them be', run: () => ({ text: '"Three," says the stallholder, quietly, as you go.' }) }
      ]
    })
  },

  bakers_dozen: {
    where: 'town', chance: 0.4, suits: town => GOODS.wheat.dear.includes(town.biome) || town.population > 500,
    open: 'Find out why the baker is crying.',
    rumour: place => `There's no bread to be had in ${place}. "The baker's got no flour," says a carter. "Whoever sorts that out will never want for a bun."`,
    note: place => `The baker in ${place} needs 26 wheat, and would owe you a favour.`,
    begin: () => {
      const { adventurer } = journey;
      const wheat = 26;
      return {
        portrait: 'baker',
        text: `"No wheat," says the baker. "Not a grain, and two dozen loaves promised by morning." He counts on his fingers. "Twenty-six. I'd need ${wheat}."`,
        choices: [
          { label: `Give him ${wheat} wheat`, needs: () => (adventurer.goods.wheat >= wheat ? null : `You don't have ${wheat} wheat.`), run: () => {
            adventurer.unload('wheat', wheat);
            gain('bakers_dozen', {});
            return { good: true, sound: 'chest', text: 'He writes something on a card and stamps it with a bun. "Show them that," he says. "Any market. Tell them a dozen is thirteen, and that I said so."' };
          } },
          { label: 'Wish him luck', run: () => ({ text: 'He wishes you luck too, in a floury sort of way.' }) }
        ]
      };
    }
  },

  stone_sword: {
    where: 'town', chance: 1, suits: town => ['mountain', 'temperate_deciduous_forest', 'taiga', 'shrubland', 'tundra'].includes(town.biome) && town.population < 3000,
    open: 'Have a go at the sword in the stone.',
    rumour: place => `"There's a sword stuck in a stone in ${place}," says a boy. "My brother had a go. My uncle had a go. The goat had a go."`,
    note: place => `There's a sword in a stone in ${place}, waiting for a better swordfighter.`,
    begin: () => {
      const strength = journey.adventurer.skill('swordfighting') + luck.between(0, 2);
      return {
        scene: 'grassland', portrait: 'fencing_master',
        text: 'It stands in the middle of the square with a railing around it. There\'s a queue, and a man selling pies to the queue. After an hour you reach the front.',
        choices: [
          { label: 'Pull', run: () => {
            if (strength >= 7) {
              journey.adventurer.gear.blade = 'stone';
              gain('stone_sword');
              return { good: true, sound: 'sword', text: `It comes out like a knife out of a pie. Nobody speaks. Then the pieman says, "Well, that's me finished," and the whole square starts to cheer. You have ${BLADES.stone.name}.` };
            }
            journey.adventurer.practise('swordfighting', 2);
            return { sound: 'stone', text: luck.sample([
              'It doesn\'t move. You nod, as if you had only wanted to check. You\'ll need to be a better swordfighter than this.',
              'You pull until you see small lights. It may have hummed. It may have been you. You\'ll need to be a better swordfighter than this.'
            ]) };
          } },
          { label: 'Buy a pie instead', run: () => { journey.adventurer.heal(3); return { text: 'It\'s a good pie.' }; } }
        ]
      };
    }
  },

  boots: {
    where: 'market', chance: 0.3, suits: town => town.population > 800,
    open: 'Hear out the cobbler about his "seven-league boots".',
    rumour: place => `"Seven-league boots!" says a woman with sore feet. "In ${place}! I didn't read the label. You should read the label."`,
    note: place => `The cobbler in ${place} wants a ruby for the seven-league boots.`,
    begin: () => ({
      portrait: 'hermit',
      text: '"Seven-league boots," says the cobbler. "A ruby the pair. They\'ll make any journey seven leagues shorter." He is careful about how he says it. "Exactly seven."',
      choices: [
        { label: 'Give him a ruby', needs: () => (rubies() >= 1 ? null : 'You don\'t have a ruby.'), run: () => {
          journey.adventurer.unload('rubies', 1);
          gain('boots');
          return { good: true, sound: 'coins', text: 'They fit beautifully. You take a step. It\'s an ordinary step. You have the feeling that you\'ve been told the truth.' };
        } },
        { label: 'Keep your ruby', run: () => ({ text: '"Very wise," says the cobbler, sadly.' }) }
      ]
    })
  }
};

/** Three more turn up on the road: from a sheep, a skeleton, and the sea. */
export const FOUND_ON_THE_ROAD = ['sheeps_clothing', 'skeleton_key', 'albatross', 'grain_of_salt'];

export function placeQuests(towns, random) {
  const quests = {};
  const taken = new Set(['Flossvale']);
  for (const [key, quest] of Object.entries(QUESTS)) {
    const all = Object.values(towns).filter(town => !taken.has(town.name));
    const fitting = all.filter(quest.suits);
    const { name } = random.sample(fitting.length ? fitting : all);
    taken.add(name);
    quests[key] = { place: name, showing: false, heard: false };
  }
  return quests;
}

/** Decide, on arrival, which of the town's secrets are out today. */
export function wakeQuests(town) {
  for (const [key, state] of Object.entries(journey.quests)) {
    const quest = QUESTS[key];
    if (state.place !== town.name) continue;
    state.showing = (!quest.ready || quest.ready()) && (state.heard || luck.chance(quest.chance));
  }
}

/** That's your chance gone for today. If it's still to be had, you know where. */
export function leaveQuest(key, town) {
  const quest = journey.quests[key];
  if (!quest || quest.place !== town.name) return; // it's yours, or it has moved on
  quest.showing = key === 'stone_sword'; // the stone isn't going anywhere
  quest.heard = true;
  quest.met = true;
}

/** What you know of the wonders you haven't got yet. */
export const leads = () => Object.entries(journey.quests).filter(([, quest]) => quest.heard)
  .map(([key, { place, met }]) => (met && QUESTS[key].note ? QUESTS[key].note(place) : QUESTS[key].rumour(place)));

export function questsShowing(where, town) {
  return Object.entries(journey.quests)
    .filter(([key, state]) => state.place === town.name && state.showing && QUESTS[key].where === where)
    .map(([key]) => ({ key, label: QUESTS[key].open, begin: QUESTS[key].begin }));
}

export function cutOpenGoose() {
  const { adventurer } = journey;
  delete adventurer.wonders.golden_goose;
  adventurer.stow('food', 4);
  return 'Inside the goose is a goose. It was a very ordinary goose, all the way through. You have four food.';
}
