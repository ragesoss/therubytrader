import { success, failure } from './action.js';
import { journey } from '../state/state.js';
import { MONEY } from '../concepts/goods.js';
import { passDays } from '../state/calendar.js';
import { number } from '../utilities/words.js';

export function rest(town) {
  const { adventurer } = journey;
  const cost = town.inn;
  if (!adventurer.canAfford(cost)) {
    const healed = adventurer.heal(4);
    passDays(1);
    return failure(`You can't afford a bed at ${cost} ${MONEY}. The innkeeper lets you have the stable, and the horse is very understanding.${healed ? ` You get back ${healed} life.` : ''}`);
  }
  adventurer.pay(cost);
  adventurer.heal();
  passDays(1);
  return success(`You have ${number(adventurer.money)} ${MONEY} left. You're at full life.`);
}
