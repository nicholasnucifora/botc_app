import type { CharacterModule } from '../types';
import { validateOneOfTwo, type OneOfTwoRules } from './oneOfTwo';

/** "You start knowing that 1 of 2 players is a particular Minion." */
export const investigatorRules: OneOfTwoRules = {
  holderId: 'investigator',
  team: 'minion',
  allowsZero: false,
};

export const investigator: CharacterModule = {
  id: 'investigator',
  validateSetup: (ctx) => validateOneOfTwo(ctx, investigatorRules),
  night: { kind: 'oneOfTwo', rules: investigatorRules },
};
