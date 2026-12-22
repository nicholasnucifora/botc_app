import { findCharacter } from '../../../data/characters';
import type { SetupIssue } from '../../setup/issues';
import type { CharacterModule } from '../types';

/**
 * "You do not know you are the Drunk. You think you are a Townsfolk character, but you are not."
 * Setup: the Drunk's token is swapped for a Townsfolk that is not otherwise in play.
 */
export const drunk: CharacterModule = {
  id: 'drunk',
  validateSetup(ctx) {
    const issues: SetupIssue[] = [];
    for (const player of ctx.withCharacter('drunk')) {
      const who = ctx.label(player.id);
      const believed = player.believedCharacterId;
      const def = believed ? findCharacter(believed) : undefined;
      const fail = (message: string) =>
        issues.push({ severity: 'error', section: 'grimoire', message, playerIds: [player.id] });

      if (!believed || !def) {
        fail(`${who} is the Drunk: choose which Townsfolk they think they are.`);
      } else if (def.team !== 'townsfolk') {
        fail(`${who} is the Drunk, so they must think they're a Townsfolk, not ${def.name}.`);
      } else if (!ctx.script.characterIds.includes(believed)) {
        fail(`${who} thinks they're the ${def.name}, which isn't on this script.`);
      } else {
        const real = ctx.withCharacter(believed);
        if (
          real.length > 0 &&
          !(ctx.state.storytellerCharacters.includes('pope') && real.length > 1)
        ) {
          fail(
            `${who} (Drunk) thinks they're the ${def.name}, but ${ctx.label(real[0]!.id)} is the ${def.name}. The Drunk's Townsfolk must not be in play.`,
          );
        }
      }
    }
    return issues;
  },
};
