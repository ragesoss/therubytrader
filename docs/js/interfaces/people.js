// Scenes for the people who keep a town going, to be played by a Conversation.

import { journey, luck } from '../state/state.js';
import { COMPANIONS, PARTY_SIZE } from '../concepts/companions.js';
import { MONEY } from '../concepts/goods.js';
import { SKILLS } from '../concepts/skills.js';
import { RUBIES_NEEDED } from '../concepts/quests/ascend.js';
import { hire, partWith, lessonOffer, takeLesson, beSearched, slipBy, payBribe, bribe, chanceToSlipBy, chanceToBribe } from '../actions/town_actions.js';
import { commaList, number } from '../utilities/words.js';

/** Somebody at the inn who's looking for work. */
export function guestScene(town) {
  const { key } = town.guest;
  const { name, trade, wage, fee, skills, quirk, pitch } = COMPANIONS[key];
  const { adventurer } = journey;
  const best = SKILLS.filter(skill => skills[skill] >= 4).sort((a, b) => skills[b] - skills[a]).map(skill => `${skill} ${skills[skill]}`);
  const full = adventurer.companions.length >= PARTY_SIZE;
  const takeOn = () => { const result = hire(town); return { good: result.success, sound: 'coins', text: result.text }; };
  return {
    portrait: `c_${key}`, heading: `${name}, ${trade}`,
    text: `${pitch} You buy a round, and talk it over. ${name} has ${commaList(best)}. ${/^The /.test(quirk) ? quirk : `${name} ${quirk[0].toLowerCase()}${quirk.slice(1)}`} The price is ${fee} ${MONEY} now, and ${wage} a day.`,
    choices: [
      ...(full
        ? adventurer.companions.map(other => ({
          label: `Say goodbye to ${COMPANIONS[other].name}, and take on ${name}`, needs: () => (adventurer.canAfford(fee) ? null : `You don't have ${fee} ${MONEY}.`),
          run: () => { partWith(other); return takeOn(); }
        }))
        : [{ label: `Take ${name} on`, note: `${fee} ${MONEY} now, and ${wage} a day`, needs: () => (adventurer.canAfford(fee) ? null : `You don't have ${fee} ${MONEY}.`), run: takeOn }]),
      { label: 'Finish your drink', run: () => ({ text: `${name} nods, and goes back to looking at the door.` }) }
    ]
  };
}

export function masterScene(town) {
  const { name, trade, portrait, pitch, skill, level, fee } = lessonOffer(town);
  const { adventurer } = journey;
  return {
    portrait, heading: `${name}, ${trade}`,
    text: fee ? `${pitch} Your ${skill} is ${level}.` : `"There's nothing more I can teach you," says ${name}, and seems to mean it kindly.`,
    choices: [
      ...(fee ? [{
        label: `Take a lesson in ${skill}`, note: `${number(fee)} ${MONEY}, and three days`, needs: () => (adventurer.canAfford(fee) ? null : `Lessons are ${number(fee)} ${MONEY}, and you don't have it.`),
        run: () => { const result = takeLesson(town); return { good: result.success, sound: 'holy', text: result.text }; }
      }] : []),
      { label: 'Leave', run: () => null }
    ]
  };
}

/** Whoever sits by the gate. Turritopsis is a jellyfish that, when it has had enough of being old, starts again. */
export function gateScene() {
  const { adventurer } = journey;
  const first = !journey.gateFound;
  journey.gateFound = true;
  const has = adventurer.goods.rubies;
  const enough = has >= RUBIES_NEEDED;
  const count = has === 0 ? 'You have none.' : has === 1 ? 'You have one.' : `You have ${has}.`;
  return {
    portrait: 'turritopsis', heading: 'The gate', sound: 'bell',
    text: first
      ? `The gate stands on its own in a back yard, between a rain barrel and some washing. There's nothing behind it but wall. Somebody who might be nine or nine hundred is sitting beside it, shelling peas. "Turritopsis," they say. "Don't get up. It's a hundred rubies." ${enough ? 'They look at your pack, and put down the peas.' : count}`
      : `"Still a hundred," says Turritopsis, not looking up from the peas. ${enough ? 'Then they do look up.' : count}`,
    choices: [
      { label: 'Use your hoard of rubies to ascend into immortality.', lead: true, needs: () => (enough ? null : `You need ${RUBIES_NEEDED - has} more.`), run: () => ({ ascend: true }) },
      { label: 'Ask what\'s on the other side', run: () => ({ text: luck.sample([
        '"Nobody\'s ever come back to complain," says Turritopsis.',
        '"The same as here," says Turritopsis, "only you don\'t have to hurry."',
        '"I\'ve been through eleven times," says Turritopsis. "I keep forgetting what I went in for."'
      ]) }) },
      { label: 'Leave them to the peas', run: () => null }
    ]
  };
}

/** The town watch, who would like a look in that pack. */
export function watchScene(town, { again = false } = {}) {
  const { adventurer } = journey;
  const n = adventurer.goods.relics;
  const cost = Math.min(bribe(), adventurer.money);
  const caught = outcome => ({ ...outcome, next: () => watchScene(town, { again: true }) });
  return {
    portrait: 'yellowjacket', sound: 'human-hit',
    text: again ? 'The sergeant rolls up one sleeve, slowly. "Let\'s have that pack, then."'
      : `"Morning," says a sergeant of the watch at the gate of ${town.name}. "Nothing in there that shouldn't be, is there?" You have ${n === 1 ? 'a relic' : `${n} relics`} at the bottom of your pack. The pack feels suddenly transparent.`,
    choices: [
      ...(again ? [] : [
        { label: 'Slip in with the crowd', skill: 'stealth', odds: chanceToSlipBy, run: () => { const result = slipBy(); return result.success ? { good: true, text: result.text } : caught({ text: result.text }); } },
        { label: `Make a donation (${number(cost)} ${MONEY})`, skill: 'streetwise', odds: chanceToBribe, needs: () => (adventurer.money >= 10 ? null : 'You haven\'t enough to be generous with.'), run: () => { const result = payBribe(); return result.success ? { good: true, sound: 'coins', text: result.text } : caught({ text: result.text }); } }
      ]),
      { label: 'Hand over the pack', note: 'They\'ll take the relics, and fine you.', run: () => { const result = beSearched(); return { sound: 'chest', text: result.text }; } },
      { label: 'Fight', note: 'They won\'t forget it.', run: () => ({ fight: 'yellowjacket', watch: true, text: '"Oh, I was hoping you\'d say that," says the sergeant.' }) }
    ]
  };
}
