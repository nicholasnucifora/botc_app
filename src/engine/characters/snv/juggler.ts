import { getCharacter } from '../../../data/characters';
import type { GameState, JugglerGuesses } from '../../model/state';
import type { PlayerId } from '../../model/types';
import { inform, numberSuggestions } from '../../night/answers';
import { firstNightWith } from '../../selectors/players';
import { hasAbility, remindersOn } from '../../selectors/status';
import type { CharacterModule } from '../types';

/** The Juggler's real guesses from the day before this night, if they made any. */
export function jugglerGuessesFor(
  state: GameState,
  jugglerId: PlayerId,
  day: number,
): JugglerGuesses | undefined {
  const player = state.players[jugglerId];
  if (!player || firstNightWith(player) > day) return;
  return state.jugglerGuesses.find((g) => {
    if (g.jugglerId !== jugglerId || g.day !== day || !g.guesses.length) return false;
    if (g.real) return true;
    return (
      g.whileDead &&
      remindersOn(state, jugglerId).some(
        (r) =>
          r.label === 'Has Ability' &&
          r.sourceCharacterId === 'bonecollector' &&
          r.phase.kind === 'night' &&
          r.phase.night === day + 1,
      )
    );
  });
}

/**
 * "On your 1st day, publicly guess up to 5 players' characters. That night, you learn how many
 * you got correct." Guesses are checked when they're made (later changes don't count). If they
 * guessed while drunk but are sober tonight, the number is still true.
 */
export const juggler: CharacterModule = {
  id: 'juggler',
  wakes: ({ state, player, night }) =>
    hasAbility(state, player.id) && jugglerGuessesFor(state, player.id, night - 1) !== undefined,
  night: {
    kind: 'number',
    prompt: 'How many of your guesses were correct',
    max: (ctx) => jugglerGuessesFor(ctx.state, ctx.actor.id, ctx.night - 1)?.guesses.length ?? 0,
    notices(ctx) {
      const record = jugglerGuessesFor(ctx.state, ctx.actor.id, ctx.night - 1);
      if (!record) return [];
      return [
        {
          tone: 'info',
          text: `Their guesses today: ${record.guesses
            .map((g) => `${ctx.label(g.playerId)} as the ${getCharacter(g.characterId).name}`)
            .join('; ')}. ${record.correct} correct when guessed.`,
        },
      ];
    },
    highlights: (ctx) =>
      (jugglerGuessesFor(ctx.state, ctx.actor.id, ctx.night - 1)?.guesses ?? []).map((g) => ({
        playerId: g.playerId,
        tone: 'info' as const,
        label: `Guessed: ${getCharacter(g.characterId).name}`,
      })),
    answer(ctx) {
      const record = jugglerGuessesFor(ctx.state, ctx.actor.id, ctx.night - 1);
      if (!record) return { truth: null, options: [] };
      return inform(
        ctx,
        { truth: record.correct, options: [] },
        numberSuggestions(record.guesses.length),
      );
    },
  },
};
