// life, copper, damage and skill are the numbers these creatures have always
// had. Loot is [least, most, chance]. Damage is rolled and then skill is added.
//
// kind decides what else you can try:
//   folk    can be talked round      beast   can be fed
//   undead  neither                  spirit  can be talked to, if you're brave

const f = (name, the, kind, life, skill, damage, extra = {}) => ({ name, the, kind, life, skill, damage, copper: [0, 0], loot: {}, evade: 0, ...extra });

export const FOES = {
  goblin: f('a goblin', 'the goblin', 'folk', [2, 7], 2, [0, 2], {
    copper: [0, 4], loot: { food: [0, 2, 0.4] }, art: ['goblin', 'goblin2'], sound: 'goblin',
    about: 'Small, green and optimistic. Every road has one.'
  }),
  gargoyle: f('a gargoyle', 'the gargoyle', 'spirit', [7, 15], 2, [0, 4], {
    copper: [2, 2], loot: { relics: [1, 1, 0.06] }, sound: 'troll', hit: 'stone', evade: 0.05,
    about: 'Came down off a temple and has not been back. Carries exactly two copper, and will not say why.'
  }),
  ogre: f('an ogre', 'the ogre', 'folk', [11, 21], 2, [1, 5], {
    copper: [0, 59], loot: { hide: [0, 3, 1], silver: [0, 2, 0.15] }, sound: 'ogre',
    about: 'Slow, and sorry about it, right up to the moment it catches you.'
  }),
  merfolk: f('a mer warrior', 'the merman', 'folk', [5, 8], 3, [1, 4], {
    copper: [0, 24], loot: { silver: [0, 2, 0.2] }, sound: 'mermen',
    about: 'Regards the beach as a sort of doorstep, and you as a sort of salesman.'
  }),
  naga: f('a naga', 'the naga', 'folk', [4, 7], 3, [1, 4], {
    copper: [0, 9], loot: { silver: [1, 1, 0.1] }, sound: 'naga',
    about: 'Half serpent, half swordfighter, all elbows.'
  }),
  sea_serpent: f('a sea serpent', 'the great serpent', 'beast', [12, 19], 3, [5, 11], {
    loot: { hide: [0, 3, 1] }, sound: 'hiss', evade: 0.05,
    about: 'If you can see the whole of it, you are looking at two of them.'
  }),
  orc: f('an orc', 'the orc', 'folk', [3, 8], 3, [1, 3], {
    copper: [0, 7], loot: { food: [0, 2, 0.4], tools: [0, 1, 0.4] }, sound: 'orc',
    about: 'Takes pride in its work. Its work is you.'
  }),
  reaper: f('a reaper', 'the reaper', 'undead', [3, 7], 3, [2, 5], {
    loot: { silver: [0, 2, 0.5] }, sound: 'skeleton', evade: 0.06,
    about: 'Not the Reaper. There are several.'
  }),
  lizardman: f('a lizardman', 'the lizardman', 'folk', [3, 7], 3, [1, 3], {
    copper: [0, 9], loot: { tools: [1, 1, 0.1], silver: [1, 1, 0.1], hide: [1, 1, 0.1] }, sound: 'drake',
    about: 'Stands very still for a very long time, and then does not.'
  }),
  zombie: f('a zombie', 'the zombie', 'undead', [2, 8], 2, [0, 2], {
    sound: 'zombie', evade: -0.08,
    about: 'Has nothing, wants nothing, except the one thing.'
  }),
  marsh_ghoul: f('a marsh ghoul', 'the ghoul', 'undead', [15, 28], 1, [6, 10], {
    loot: { relics: [1, 1, 0.15], silver: [1, 1, 0.15], rubies: [1, 1, 0.02] }, sound: 'zombie', evade: -0.05,
    about: 'The marsh gives back what it is given. It gave back this.'
  }),
  goblin_wolfrider: f('a goblin wolfrider', 'the wolfrider', 'folk', [3, 8], 3, [0, 3], {
    copper: [0, 14], loot: { food: [0, 3, 0.8], cloth: [0, 2, 0.6], silver: [1, 1, 0.07] }, sound: 'wolf', swift: true,
    about: 'A goblin with prospects.'
  }),
  troll: f('a troll', 'the troll', 'folk', [15, 30], 4, [5, 10], {
    copper: [0, 19], loot: { food: [0, 5, 0.7], hide: [0, 3, 0.6], tools: [0, 1, 0.4], rubies: [1, 1, 0.04], silver: [0, 3, 0.4] }, sound: 'troll',
    about: 'Run. If you are reading this to find out whether to run: run.'
  }),

  // ---- met since ----
  wolf: f('a wolf', 'the wolf', 'beast', [4, 9], 2, [0, 3], {
    loot: { hide: [1, 1, 0.3], furs: [1, 1, 0.25] }, sound: 'wolf', swift: true,
    about: 'Follows for a day before you see it. By then it knows what you had for lunch.'
  }),
  sheep: f('a sheep', 'the sheep', 'beast', [7, 11], 3, [1, 5], {
    loot: { cloth: [1, 3, 1] }, sound: 'wolf', swift: true, disguise: 'something in sheep\'s clothing',
    about: 'What big teeth it had.'
  }),
  bear: f('a bear', 'the bear', 'beast', [12, 20], 2, [3, 7], {
    loot: { furs: [1, 2, 0.75], food: [0, 3, 0.5] }, sound: 'yeti',
    about: 'Mostly wants to be left alone. Has mostly not been.'
  }),
  boar: f('a wild boar', 'the boar', 'beast', [6, 11], 2, [1, 4], {
    loot: { food: [2, 6, 0.9], hide: [1, 1, 0.5] }, sound: 'boar',
    about: 'Bacon, but not without an argument.'
  }),
  giant_rat: f('a giant rat', 'the rat', 'beast', [2, 5], 1, [0, 2], {
    loot: { food: [0, 1, 0.5] }, sound: 'bat',
    about: 'Giant for a rat. You have seen worse at the inn.'
  }),
  giant_ant: f('a giant ant', 'the ant', 'beast', [3, 7], 2, [1, 2], {
    loot: { food: [0, 2, 0.35] }, sound: 'bite',
    about: 'It can carry fifty times its own weight. You are well under that.'
  }),
  giant_spider: f('a giant spider', 'the spider', 'beast', [8, 14], 3, [2, 5], {
    loot: { cloth: [1, 3, 0.65] }, sound: 'squishy',
    about: 'The silk is very good. The way of getting it is not.'
  }),
  giant_scorpion: f('a giant scorpion', 'the scorpion', 'beast', [7, 13], 3, [2, 5], {
    loot: { relics: [1, 1, 0.04] }, sound: 'claws', evade: 0.04,
    about: 'It will tell you that it can\'t help it. It\'s right.'
  }),
  scarab: f('a scarab', 'the scarab', 'beast', [2, 6], 3, [0, 3], {
    loot: { relics: [1, 1, 0.03], silver: [1, 1, 0.05] }, sound: 'claws', evade: 0.08,
    about: 'Rolls the sun across the sky, or something round, anyway.'
  }),
  crocodile: f('a crocodile', 'the crocodile', 'beast', [9, 15], 2, [3, 7], {
    loot: { hide: [1, 3, 0.85] }, sound: 'hiss',
    about: 'Weeps while it eats you. Nobody is convinced.'
  }),
  vampire_bat: f('a vampire bat', 'the bat', 'beast', [2, 6], 4, [0, 1], {
    sound: 'bat', drains: true, swift: true, evade: 0.06,
    about: 'Shares its supper with neighbours who went without. Tonight you are supper.'
  }),
  glyptodon: f('a glyptodon', 'the glyptodon', 'beast', [13, 21], 1, [2, 5], {
    loot: { hide: [1, 3, 0.95] }, sound: 'stone', evade: 0.12,
    about: 'An armadillo the size of a cart. It thought everybody had forgotten about it.'
  }),
  yeti: f('a yeti', 'the yeti', 'beast', [14, 24], 3, [4, 8], {
    loot: { furs: [1, 3, 0.85] }, sound: 'yeti',
    about: 'Nobody believes you.'
  }),
  gryphon: f('a gryphon', 'the gryphon', 'beast', [12, 18], 4, [4, 8], {
    loot: { furs: [1, 1, 0.4], silver: [1, 2, 0.35], rubies: [1, 1, 0.05] }, sound: 'gryphon', swift: true,
    about: 'Lines its nest with anything that shines.'
  }),
  walking_tree: f('a walking tree', 'the tree', 'spirit', [16, 26], 1, [4, 7], {
    loot: { food: [1, 6, 0.5], spice: [1, 1, 0.12] }, sound: 'wose', evade: -0.08,
    about: 'It remembers when you were an acorn. No, that was somebody else.'
  }),
  skeleton: f('a skeleton', 'the skeleton', 'undead', [5, 10], 2, [1, 4], {
    copper: [0, 8], loot: { silver: [1, 1, 0.08], relics: [1, 1, 0.05] }, sound: 'skeleton',
    about: 'Nothing personal. Nothing at all, really.'
  }),
  ghost: f('a ghost', 'the ghost', 'undead', [6, 10], 4, [1, 4], {
    loot: { silver: [1, 1, 0.25] }, sound: 'wail', evade: 0.14,
    about: 'Has unfinished business. You are not it, but you will do.'
  }),
  wraith: f('a wraith', 'the wraith', 'undead', [10, 16], 4, [3, 7], {
    loot: { silver: [1, 2, 0.35], relics: [1, 1, 0.1] }, sound: 'wail', evade: 0.08, drains: true,
    about: 'A cold spot with opinions.'
  }),
  dark_adept: f('a dark adept', 'the adept', 'folk', [6, 10], 4, [4, 8], {
    copper: [5, 30], loot: { relics: [1, 1, 0.28], silver: [1, 1, 0.3] }, sound: 'human', hit: 'dark', evade: -0.05,
    about: 'Reads from a book while you hit them. Try not to let them finish the page.'
  }),
  saurian_mystic: f('a saurian mystic', 'the mystic', 'folk', [6, 10], 4, [3, 6], {
    copper: [0, 20], loot: { spice: [1, 1, 0.4], relics: [1, 1, 0.1] }, sound: 'drake', hit: 'dark',
    about: 'Knows your future. Would rather not say.'
  }),
  bandit: f('a bandit', 'the bandit', 'folk', [5, 11], 3, [1, 4], {
    copper: [6, 42], loot: { wine: [1, 2, 0.25], cloth: [1, 3, 0.3], silver: [1, 1, 0.15] }, art: ['bandit', 'bandit2'], sound: 'human',
    about: 'Went into business for themselves. Their business is yours.'
  }),
  jinn: f('a jinn', 'the jinn', 'spirit', [14, 22], 4, [3, 8], {
    loot: { spice: [1, 2, 0.5], silver: [1, 3, 0.5], rubies: [1, 1, 0.16] }, sound: 'lich', hit: 'flame', evade: 0.06,
    about: 'A thousand years in a lamp. You would be short-tempered too.'
  }),
  lake_serpent: f('a lake serpent', 'the serpent', 'beast', [12, 18], 3, [4, 9], {
    loot: { hide: [0, 3, 1] }, sound: 'hiss',
    about: 'Everyone in the last town had a drawing of it. None of the drawings agree.'
  }),
  giant_cuttlefish: f('a giant cuttlefish', 'the cuttlefish', 'beast', [14, 22], 2, [3, 8], {
    loot: { food: [4, 10, 0.95] }, sound: 'squishy',
    about: 'Three hearts, ten arms, and it has just gone the exact colour of being annoyed.'
  }),
  drowned_captain: f('a drowned captain', 'the captain', 'undead', [10, 16], 3, [2, 6], {
    copper: [10, 60], loot: { silver: [1, 2, 0.5], rubies: [1, 1, 0.07], relics: [1, 1, 0.12] }, sound: 'zombie',
    about: 'Went down with the ship, and came back up to complain about it.'
  }),
  mudcrawler: f('a mudcrawler', 'the mudcrawler', 'spirit', [3, 8], 1, [1, 3], {
    loot: { relics: [1, 1, 0.04], rubies: [1, 1, 0.012] }, sound: 'squishy', evade: -0.04,
    about: 'Some mud that had an idea.'
  }),
  orc_warlord: f('an orc warlord', 'the warlord', 'folk', [18, 26], 4, [4, 8], {
    copper: [30, 90], loot: { tools: [1, 2, 0.6], silver: [1, 3, 0.6], rubies: [1, 1, 0.1] }, sound: 'orc',
    about: 'Has read a book about leadership. Still has the author\'s hand.'
  }),
  yellowjacket: f('a sergeant of the watch', 'the sergeant', 'folk', [10, 15], 4, [2, 5], {
    copper: [4, 20], sound: 'human',
    about: 'The town watch, called yellowjackets for the coat, and because there is never just one.'
  }),

  // ---- keepers of the dungeons, one species each ----
  rotundus: f('Count Rotundus', 'the Count', 'undead', [30, 34], 5, [3, 7], {
    sound: 'bat', drains: true, boss: 'Desmodus', evade: 0.04,
    about: 'Desmodus rotundus. Will insist on introducing himself first. It\'s manners, and it\'s also the invitation he needs.'
  }),
  lucifugus: f('Lucifugus the lich', 'the lich', 'undead', [27, 31], 6, [4, 9], {
    sound: 'lich', hit: 'dark', boss: 'Myotis',
    about: 'Myotis lucifugus. The name means "flees the light". He has not had to for some time.'
  }),
  senex: f('Senex, the last centurion', 'the centurion', 'undead', [34, 40], 5, [3, 7], {
    sound: 'skeleton', boss: 'Centurio',
    about: 'Centurio senex. He was told to hold this position. Nobody ever came to tell him anything else.'
  }),
  helvum: f('the ghost of Helvum', 'the ghost', 'undead', [28, 33], 6, [2, 8], {
    sound: 'wail', evade: 0.12, boss: 'Eidolon',
    about: 'Eidolon helvum. One ghost, but it migrates in millions.'
  }),
  horrens: f('Horrens the dragon', 'the dragon', 'beast', [44, 52], 5, [6, 13], {
    sound: 'drake', hit: 'flame', boss: 'Furipterus',
    about: 'Furipterus horrens. Sleeps on a pile of rubies, which is bad for the back and worse for the temper.'
  }),
  alba: f('Alba, the white terror', 'the white terror', 'beast', [38, 44], 4, [5, 10], {
    sound: 'yeti', art: ['yeti'], boss: 'Ectophylla',
    about: 'Ectophylla alba. Sleeps in a tent that it folds out of a single leaf. You may not find this charming at the time.'
  }),
  gigas: f('Gigas', 'the giant', 'folk', [42, 50], 4, [5, 12], {
    sound: 'troll', boss: 'Macroderma',
    about: 'Macroderma gigas. There is a lot of Gigas, and all of it is awake now.'
  }),
  spectrum: f('the Spectrum', 'the Spectrum', 'undead', [32, 37], 6, [4, 9], {
    sound: 'lich', evade: 0.08, boss: 'Vampyrum',
    about: 'Vampyrum spectrum. Not a vampire. It is tired of explaining this.'
  }),
  pallidus: f('Pallidus', 'Pallidus', 'undead', [30, 35], 6, [4, 8], {
    sound: 'skeleton', hit: 'dark', boss: 'Antrozous',
    about: 'Antrozous pallidus. Eats scorpions, and doesn\'t mind the sting.'
  })
};

export const FOE_KEYS = Object.keys(FOES);
export const isBoss = key => Boolean(FOES[key].boss);
export const portraitOf = foe => foe.art || foe.key;

/** Meet one: roll its life, purse and pockets. */
export function meet(key, random, { stronger = 0 } = {}) {
  const kind = FOES[key];
  const loot = {};
  for (const [good, [least, most, chance]] of Object.entries(kind.loot)) {
    if (random.chance(chance)) {
      const n = random.between(least, most);
      if (n > 0) loot[good] = n;
    }
  }
  const life = random.between(...kind.life) + stronger;
  return {
    key, life, maxLife: life, skill: kind.skill, copper: random.between(...kind.copper), loot,
    art: kind.art ? random.sample(kind.art) : key
  };
}
