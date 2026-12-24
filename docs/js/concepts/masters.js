export const MASTERS = {
  survival: {
    name: 'Rangifer', trade: 'huntsman', portrait: 'huntsman',
    pitch: '"You walk like somebody carrying a piano," says Rangifer. "I can fix that."',
    lesson: 'You spend three days being lost on purpose.'
  },
  stealth: {
    name: 'Martes', trade: 'nobody in particular', portrait: 'assassin',
    pitch: 'You\'ve been sitting there for an hour before you notice Martes, who has been sitting there for two.',
    lesson: 'For three days you try to take a bell off a cat. By the end you can. The cat is furious.'
  },
  swordfighting: {
    name: 'Xiphias', trade: 'fencing master', portrait: 'fencing_master',
    pitch: '"En garde," says Xiphias, and then, very sadly, "No. No. Oh dear. Sit down."',
    lesson: 'You spend three days being hit with a stick, and learn where not to be.'
  },
  streetwise: {
    name: 'Pica', trade: 'collector', portrait: 'captain',
    pitch: '"First lesson\'s free," says Pica, holding up your purse. "The rest aren\'t."',
    lesson: 'After three days you win your own hat back, and you call that graduation.'
  }
};

export const BEST_TAUGHT = 8; // after that you're on your own

export const feeFor = level => 40 * level + 60 * level * level;
