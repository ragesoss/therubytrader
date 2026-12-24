export const SKILLS = ['survival', 'stealth', 'swordfighting', 'streetwise'];

export const SKILL_NOTES = {
  survival: 'Travel further between towns, and know what a hungry animal wants.',
  stealth: 'Get away from trouble, dodge its claws, and pass the watch unnoticed.',
  swordfighting: 'Hit more often, and harder.',
  streetwise: 'Keep more of every sale, hear more, and talk your way out.'
};

export const MAX_SKILL = 12;

/** Practice it takes to go from this level to the next. */
export const practiceFor = level => 10 + 12 * level + 4 * level * level;
