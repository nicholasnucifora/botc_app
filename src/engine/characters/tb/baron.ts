import type { CharacterModule } from '../types';

/** "There are extra Outsiders in play. [+2 Outsiders]" */
export const baron: CharacterModule = {
  id: 'baron',
  setupModifier: (counts) => ({
    ...counts,
    townsfolk: counts.townsfolk - 2,
    outsider: counts.outsider + 2,
  }),
};
