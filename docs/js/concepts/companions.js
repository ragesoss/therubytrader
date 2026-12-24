// People you can share the road with. Your party is as good at a thing as
// whoever is best at it, so hire for what you lack.

export const COMPANIONS = {
  vulpes: {
    name: 'Vulpes', trade: 'smuggler', wage: 7, fee: 90, skills: { survival: 2, stealth: 6, swordfighting: 2, streetwise: 4 },
    quirk: 'The watch searches you half as often.',
    pitch: '"The trick to a hidden pocket is to have an obvious one."'
  },
  ursus: {
    name: 'Ursus', trade: 'porter', wage: 6, fee: 80, skills: { survival: 4, stealth: 1, swordfighting: 5, streetwise: 1 },
    quirk: 'Carries another 80 of weight.',
    pitch: '"Is that all you\'ve got? Give it here."'
  },
  gulo: {
    name: 'Gulo', trade: 'brawler', wage: 9, fee: 140, skills: { survival: 3, stealth: 1, swordfighting: 7, streetwise: 1 },
    quirk: 'Eats one of your food every day, and sometimes the wheat.',
    pitch: '"Are you going to finish that?"'
  },
  corvus: {
    name: 'Corvus', trade: 'gossip', wage: 6, fee: 80, skills: { survival: 2, stealth: 3, swordfighting: 1, streetwise: 6 },
    quirk: 'Picks up an extra piece of news in every town.',
    pitch: '"I know something you don\'t. Several things. Shall we say six copper a day?"'
  },
  lynx: {
    name: 'Lynx', trade: 'archer', wage: 8, fee: 120, skills: { survival: 5, stealth: 4, swordfighting: 4, streetwise: 1 },
    quirk: 'Gets a shot in before any fight begins.',
    pitch: '"See that weathercock?" There is a small, distant clang.'
  },
  meles: {
    name: 'Meles', trade: 'digger', wage: 7, fee: 100, skills: { survival: 4, stealth: 3, swordfighting: 4, streetwise: 2 },
    quirk: 'Digs up more on every level of a dungeon.',
    pitch: '"People will bury anything. It\'s practically littering."'
  },
  varanus: {
    name: 'Varanus', trade: 'wayfinder', wage: 8, fee: 120, skills: { survival: 7, stealth: 3, swordfighting: 3, streetwise: 1 },
    quirk: 'Crosses marsh, jungle and desert as if they were a lawn, and so do you.',
    pitch: '"There is always a path. It is only that some of them are underwater."'
  },
  cervus: {
    name: 'Cervus', trade: 'courier', wage: 7, fee: 100, skills: { survival: 6, stealth: 4, swordfighting: 1, streetwise: 2 },
    quirk: 'Sets the pace: journeys take a fifth less time.',
    pitch: '"I could have been there and back while you were deciding."'
  },
  strix: {
    name: 'Strix', trade: 'night watch', wage: 8, fee: 120, skills: { survival: 5, stealth: 5, swordfighting: 3, streetwise: 2 },
    quirk: 'Sees trouble coming: a third fewer encounters.',
    pitch: '"Go to sleep. I don\'t."'
  },
  bufo: {
    name: 'Bufo', trade: 'apothecary', wage: 7, fee: 100, skills: { survival: 4, stealth: 1, swordfighting: 1, streetwise: 4 },
    quirk: 'Patches you up: 2 life back for every day on the road.',
    pitch: '"Don\'t lick that. Actually, do. Tell me what you see."'
  },
  panthera: {
    name: 'Panthera', trade: 'duellist', wage: 18, fee: 400, skills: { survival: 3, stealth: 6, swordfighting: 9, streetwise: 3 },
    quirk: 'Is the best blade on the isle, and priced accordingly.',
    pitch: '"I have never lost. It would be so interesting to lose."'
  },
  mustela: {
    name: 'Mustela', trade: 'pickpocket', wage: 5, fee: 70, skills: { survival: 1, stealth: 7, swordfighting: 2, streetwise: 3 },
    quirk: 'Turns up a little copper in every town, and it\'s best not to ask.',
    pitch: '"Here\'s your purse back. Consider that my references."'
  }
};

export const PARTY_SIZE = 2;
