export const BLADES = {
  knife: { name: 'a kitchen knife', hit: 0, price: 0, about: 'It was your grandmother\'s. It has seen off onions.' },
  shortsword: { name: 'a short sword', hit: 1, price: 140, about: 'A sword, but less of a commitment.' },
  sabre: { name: 'a sabre', hit: 2, price: 850, about: 'Curved, so that you can never quite put it down flat.' },
  longsword: { name: 'a longsword', hit: 3, price: 3600, about: 'Two hands, one opinion.' },
  damask: { name: 'a damask blade', hit: 4, price: 12000, about: 'The steel has a grain, like wood or water.' },
  stone: { name: 'the sword from the stone', hit: 5, price: 0, about: 'There is still a bit of stone on it.' }
};

export const ARMOURS = {
  coat: { name: 'a travelling coat', soak: 0, price: 0, about: 'Keeps the rain off. Does not keep anything else off.' },
  jerkin: { name: 'a hide jerkin', soak: 1, price: 220, about: 'It creaks. So would you.' },
  mail: { name: 'a mail shirt', soak: 2, price: 1500, about: 'Thousands of rings, and no proposal.' },
  brigandine: { name: 'a brigandine', soak: 3, price: 5200, about: 'Steel plates in a velvet jacket: dressed for either sort of evening.' },
  plate: { name: 'a harness of plate', soak: 4, price: 15000, about: 'You feel invulnerable, and need help with stairs.' }
};

export const CARRIERS = {
  pack: { name: 'a pack', holds: 300, price: 0, about: 'Three hundred, if you lean forward.' },
  frame: { name: 'a pack frame', holds: 380, price: 160, about: 'The same back, better organised.' },
  mule: { name: 'a mule', holds: 550, price: 900, about: 'Named Equus. Asked its opinion, it gives it.' },
  cart: { name: 'a mule and cart', holds: 850, price: 3800, about: 'Equus has been promoted.' },
  wagon: { name: 'a covered wagon', holds: 1400, price: 11000, about: 'It has a little door. You are very proud of the little door.' }
};

export const KIT = {
  draught: { name: 'healing draught', many: 'healing draughts', price: 18, about: 'Gives back 12 life. Tastes of the jar.' },
  herring: { name: 'red herring', many: 'red herrings', price: 24, about: 'Throw it, and whatever is chasing you will chase that instead.' },
  snake_oil: { name: 'bottle of snake oil', many: 'bottles of snake oil', price: 10, about: 'Cures everything, says the label. The label is the only part that\'s sure.' }
};

export const LADDERS = { blade: BLADES, armour: ARMOURS, carrier: CARRIERS };

/** The next thing up from what you have, if there is one for sale. */
export function nextUp(slot, current) {
  const keys = Object.keys(LADDERS[slot]).filter(key => LADDERS[slot][key].price > 0 || key === current);
  const at = keys.indexOf(current);
  return keys[at + 1] || null;
}
