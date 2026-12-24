// Colours adapted from https://www.redblobgames.com/maps/mapgen2/colormap.js,
// by way of the biome.rb that drew the first map of these parts.
//
// adjective: how a town there is described    scene: painted backdrop
// cost: how hard a league of it is to cross   monsters: who you meet, by weight

export const BIOMES = {
  ocean: {
    color: '#44447a', adjective: 'seabound', place: 'the open sea', scene: 'ocean', cost: 0.7,
    monsters: { merfolk: 6, naga: 4, sea_serpent: 2, giant_cuttlefish: 2, drowned_captain: 2 }
  },
  ocean_border: {
    color: '#33335a', adjective: 'coastal', place: 'the shallows', scene: 'voyage', cost: 0.7,
    monsters: { merfolk: 6, naga: 4, sea_serpent: 1, giant_cuttlefish: 1, drowned_captain: 1 }
  },
  lake: {
    color: '#336699', adjective: 'lakeside', place: 'the lakeshore', scene: 'lake', cost: 1.5,
    monsters: { merfolk: 4, naga: 3, goblin: 3, giant_rat: 2, lake_serpent: 1 }
  },
  river: {
    color: '#225588', adjective: 'riverside', place: 'the riverbank', scene: 'river', cost: 0.8,
    monsters: { goblin: 5, orc: 4, bandit: 3, lizardman: 2, boar: 2, giant_rat: 2, merfolk: 1, naga: 1, crocodile: 1 }
  },
  marsh: {
    color: '#2f6666', adjective: 'marsh', place: 'the marsh', scene: 'marsh', cost: 1.3,
    monsters: { lizardman: 6, zombie: 4, mudcrawler: 3, goblin: 2, crocodile: 2, saurian_mystic: 1, marsh_ghoul: 1, reaper: 1 }
  },
  glacier: {
    color: '#99ffff', adjective: 'icebound', place: 'the ice', scene: 'snow', cost: 1.5,
    monsters: { wolf: 4, yeti: 3, wraith: 1, bear: 1 }
  },
  coast: {
    color: '#a09077', adjective: 'coastal', place: 'the coast', scene: 'coast', cost: 0.82,
    monsters: { goblin: 5, merfolk: 4, naga: 3, bandit: 3, giant_rat: 2, mudcrawler: 2, sea_serpent: 1, ogre: 1 }
  },
  snow: {
    color: '#ffffff', adjective: 'snowbound', place: 'the snowfields', scene: 'snow', cost: 1.25,
    monsters: { wolf: 6, goblin_wolfrider: 4, bear: 2, yeti: 2, reaper: 1, wraith: 1, ogre: 1 }
  },
  tundra: {
    color: '#bbbbaa', adjective: 'tundra', place: 'the tundra', scene: 'snow', cost: 1,
    monsters: { wolf: 6, orc: 4, goblin_wolfrider: 4, bear: 2, skeleton: 2, yeti: 1, troll: 1 }
  },
  wasteland: {
    color: '#888888', adjective: 'wasteland', place: 'the wastes', scene: 'battlefield', cost: 1.05,
    monsters: { skeleton: 5, giant_ant: 4, gargoyle: 4, giant_scorpion: 3, dark_adept: 2, ghost: 2, jinn: 1 }
  },
  mountain: {
    color: '#555555', adjective: 'mountain', place: 'the mountains', scene: 'mountain', cost: 1.45,
    monsters: { orc: 5, goblin_wolfrider: 4, goblin: 4, gargoyle: 2, bear: 2, giant_spider: 2, ogre: 1, troll: 1, gryphon: 1 }
  },
  taiga: {
    color: '#99aa77', adjective: 'taiga', place: 'the taiga', scene: 'taiga', cost: 0.95,
    monsters: { wolf: 7, goblin: 5, bear: 3, goblin_wolfrider: 2, boar: 2, bandit: 2, walking_tree: 1, troll: 1 }
  },
  shrubland: {
    color: '#889977', adjective: 'shrubland', place: 'the scrub', scene: 'shrubland', cost: 0.8,
    monsters: { goblin: 6, boar: 5, orc: 4, bandit: 3, giant_ant: 3, glyptodon: 2, gargoyle: 1, ogre: 1 }
  },
  temperate_desert: {
    color: '#c9d29b', adjective: 'steppe', place: 'the steppe', scene: 'steppe', cost: 0.85,
    monsters: { goblin_wolfrider: 5, bandit: 4, giant_ant: 4, orc: 3, glyptodon: 2, giant_scorpion: 2, gryphon: 1 }
  },
  temperate_rain_forest: {
    color: '#448855', adjective: 'rainforest', place: 'the rainforest', scene: 'rainforest', cost: 1.1,
    monsters: { goblin: 5, giant_spider: 3, bear: 3, boar: 3, walking_tree: 3, wolf: 2, ghost: 1, troll: 1 }
  },
  temperate_deciduous_forest: {
    color: '#679459', adjective: 'woodland', place: 'the forest', scene: 'forest', cost: 0.9,
    monsters: { goblin: 8, wolf: 5, boar: 5, bandit: 5, bear: 2, giant_spider: 1, walking_tree: 1, gargoyle: 1, ogre: 1 }
  },
  grassland: {
    color: '#88aa55', adjective: 'grassland', place: 'the grasslands', scene: 'grassland', cost: 0.8,
    monsters: { goblin: 12, orc: 6, wolf: 3, boar: 3, bandit: 3, giant_rat: 2, ogre: 1, reaper: 1 }
  },
  subtropical_desert: {
    color: '#d2b98b', adjective: 'desert', place: 'the desert', scene: 'desert', cost: 1.05,
    monsters: { giant_scorpion: 5, scarab: 5, bandit: 4, giant_ant: 3, skeleton: 3, gargoyle: 1, jinn: 1 }
  },
  tropical_rain_forest: {
    color: '#337755', adjective: 'jungle', place: 'the jungle', scene: 'jungle', cost: 1.2,
    monsters: { giant_spider: 5, lizardman: 5, vampire_bat: 4, crocodile: 2, saurian_mystic: 2, naga: 2, walking_tree: 1 }
  },
  tropical_seasonal_forest: {
    color: '#559944', adjective: 'monsoon forest', place: 'the monsoon forest', scene: 'rainforest', cost: 0.95,
    monsters: { goblin: 5, lizardman: 4, boar: 4, giant_ant: 3, orc: 3, vampire_bat: 3, giant_spider: 2, bandit: 2, ogre: 1 }
  }
};

export const BIOME_KEYS = Object.keys(BIOMES);

/** Biome key -> the small integer kept in the map grid. */
export const B = Object.fromEntries(BIOME_KEYS.map((key, i) => [key, i]));

export const isSea = index => index === B.ocean || index === B.ocean_border;
export const isWater = index => isSea(index) || index === B.lake;
