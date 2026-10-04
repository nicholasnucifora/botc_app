import type { CharacterModule } from '../types';
import { validateOneOfTwo, type OneOfTwoRules } from './oneOfTwo';

/** "You start knowing that 1 of 2 players is a particular Townsfolk." */
export const washerwomanRules: OneOfTwoRules = {
  holderId: 'washerwoman',
  team: 'townsfolk',
  allowsZero: false,
};

export const washerwoman: CharacterModule = {
  id: 'washerwoman',
  validateSetup: (ctx) => validateOneOfTwo(ctx, washerwomanRules),
  night: { kind: 'oneOfTwo', rules: washerwomanRules },
};
