import type { CharacterModule } from '../types';
import { validateOneOfTwo, type OneOfTwoRules } from './oneOfTwo';

/** "You start knowing that 1 of 2 players is a particular Outsider. (Or that zero are in play.)" */
export const librarianRules: OneOfTwoRules = {
  holderId: 'librarian',
  team: 'outsider',
  allowsZero: true,
};

export const librarian: CharacterModule = {
  id: 'librarian',
  validateSetup: (ctx) => validateOneOfTwo(ctx, librarianRules),
  night: { kind: 'oneOfTwo', rules: librarianRules },
};
