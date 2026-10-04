import { alignmentOf } from '../../selectors/players';
import type { SetupIssue } from '../../setup/issues';
import type { CharacterModule } from '../types';

/**
 * "Each night, choose 2 players: you learn if either is a Demon. There is a good player that
 * registers as a Demon to you." The red herring is any good player (even the Fortune Teller
 * themself), chosen at setup and fixed for the game.
 */
export const fortuneteller: CharacterModule = {
  id: 'fortuneteller',
  validateSetup(ctx) {
    const issues: SetupIssue[] = [];
    const redHerringId = ctx.state.redHerringId;
    const realFortuneTeller = ctx.withCharacter('fortuneteller').length > 0;

    if (redHerringId === null) {
      // A Drunk who only thinks they're the Fortune Teller has no ability, so it's optional.
      if (realFortuneTeller) {
        issues.push({
          severity: 'error',
          section: 'prep',
          topic: 'fortuneteller',
          message: 'Choose the Fortune Teller’s red herring (any good player).',
        });
      }
      return issues;
    }

    const redHerring = ctx.state.players[redHerringId];
    if (redHerring && alignmentOf(redHerring) === 'evil') {
      issues.push({
        severity: 'error',
        section: 'prep',
        topic: 'fortuneteller',
        message: `The red herring must be a good player, but ${ctx.label(redHerringId)} is evil.`,
        playerIds: [redHerringId],
      });
    }
    return issues;
  },
};
