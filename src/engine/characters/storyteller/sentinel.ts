import type { CharacterModule } from '../types';

/** "There might be 1 extra or 1 fewer Outsider in play." (Fabled) */
export const sentinel: CharacterModule = {
  id: 'sentinel',
  setupVariants: (counts) =>
    [
      { ...counts, outsider: counts.outsider + 1, townsfolk: counts.townsfolk - 1 },
      { ...counts, outsider: counts.outsider - 1, townsfolk: counts.townsfolk + 1 },
    ].filter((c) => c.outsider >= 0 && c.townsfolk >= 0),
};
