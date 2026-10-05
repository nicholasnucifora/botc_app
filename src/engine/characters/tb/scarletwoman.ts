import type { CharacterModule } from '../types';

/**
 * "If there are 5 or more players alive & the Demon dies, you become the Demon. (Travellers
 * don't count.)" The takeover itself is in resolution/death.ts; the Demon's day note says
 * whether she'd take over today. She only wakes if she became the Demon (a "You are" step).
 */
export const scarletwoman: CharacterModule = {
  id: 'scarletwoman',
  wakes: () => false,
};
