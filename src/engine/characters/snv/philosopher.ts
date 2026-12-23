import { redHerringQuestion, redHerringEvents } from '../tb/redHerring';
import { getCharacter } from '../../../data/characters';
import { gameScript } from '../../setup/bootlegger';
import type { GameEvent } from '../../model/events';
import { seatedPlayers } from '../../selectors/players';
import { abilityUsed, hasAbility, abilityWorks } from '../../selectors/status';
import type { CharacterModule } from '../types';

/**
 * "Once per game, at night, choose a good character: gain that ability. If this character is
 * in play, they are drunk." They may wait. From then on they wake as that character. If they
 * choose while drunk or poisoned, they gain nothing, though they think they did (app choice:
 * marked No Ability, so the gained ability never works).
 */
export const philosopher: CharacterModule = {
  id: 'philosopher',
  // Until they choose: then they wake as the character they chose. (An Apprentice with the
  // Philosopher's ability wakes as the Philosopher until they choose, too.)
  wakes: ({ state, player }) =>
    hasAbility(state, player.id) && !abilityUsed(state, player.id, 'philosopher'),
  night: {
    kind: 'choose',
    prompt: 'You may choose a good character: you gain its ability.',
    count: 0,
    allowSelf: false,
    optional: true,
    character: {
      prompt: (ctx) =>
        ctx.actor.gainedBy === 'philosopher'
          ? 'Choose again, or tap Not tonight to keep your ability.'
          : 'Choose a good character.',
      choices: (ctx) =>
        gameScript(ctx.state).characterIds.filter((id) => {
          const team = getCharacter(id).team;
          return (team === 'townsfolk' || team === 'outsider') && id !== 'philosopher';
        }),
    },
    decisions(ctx, _choices, _answers, characterId) {
      return ctx.sober ? redHerringQuestion(ctx.state, characterId) : [];
    },
    resolve(ctx, _choices, answers, characterId) {
      if (!characterId) return { summary: 'No character chosen.', events: [] };
      const name = getCharacter(characterId).name;
      const events: GameEvent[] = [
        { type: 'PhilosopherChose', playerId: ctx.actor.id, characterId },
      ];
      // A failed earlier choice does not prevent a sober player making a fresh one.
      if (!abilityWorks(ctx.state, ctx.actor.id)) {
        events.push({
          type: 'ReminderAdded',
          reminderId: ctx.newId(),
          playerId: ctx.actor.id,
          label: 'No Ability',
          sourceCharacterId: 'philosopher',
          sourcePlayerId: null,
          expires: 'never',
        });
        return {
          summary: `${ctx.actor.name} chose the ${name}, but they're drunk or poisoned, so they gain nothing. They still wake as the ${name} from now on (any info is your call).`,
          events,
        };
      }
      events.push(...redHerringEvents(ctx.state, characterId, answers.redherring));
      const holders = seatedPlayers(ctx.state).filter(
        (p) => p.id !== ctx.actor.id && p.characterId === characterId,
      );
      for (const holder of holders) {
        events.push({
          type: 'ReminderAdded',
          reminderId: ctx.newId(),
          playerId: holder.id,
          label: 'Drunk',
          sourceCharacterId: 'philosopher',
          sourcePlayerId: ctx.actor.id,
          expires: 'never',
        });
      }
      return {
        summary: `${ctx.actor.name} gains the ${name}'s ability and wakes as the ${name} from now on.${holders.length > 0 ? ` ${holders.map((h) => ctx.label(h.id)).join(' and ')}, the ${name}, is drunk while the Philosopher's ability works.` : ''}`,
        events,
      };
    },
  },
};
