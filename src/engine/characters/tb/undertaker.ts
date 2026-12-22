import { atDeath } from '../storyteller/hindu';
import { characterAnswer } from '../../night/characterInfo';
import type { NightContext } from '../../night/behaviour';
import { executionOn } from '../../selectors/life';
import { characterSummary } from '../../selectors/players';
import type { CharacterModule } from '../types';

/** Who died by execution today (the day before this night), if anyone. */
function executedToday(ctx: Pick<NightContext, 'state' | 'night'>) {
  const execution = executionOn(ctx.state, ctx.night - 1);
  if (!execution?.died) return;
  const death = ctx.state.deaths.find(
    (d) =>
      d.cause === 'execution' &&
      d.playerId === execution.playerId &&
      d.phase.kind === 'day' &&
      d.phase.day === execution.day,
  );
  return death ? atDeath(ctx.state, death) : ctx.state.players[execution.playerId];
}

/** "Each night*, you learn which character died by execution today." */
export const undertaker: CharacterModule = {
  id: 'undertaker',
  // Only after an execution that killed someone (not an exile, nor executing a dead player).
  wakes: ({ state, player, night }) =>
    player.alive && executedToday({ state, night }) !== undefined,
  night: {
    kind: 'character',
    prompt: 'The player executed today was',
    notices(ctx) {
      const executed = executedToday(ctx);
      return executed
        ? [
            {
              tone: 'info',
              text: `Executed today: ${ctx.label(executed.id)}, the ${characterSummary(executed)}.`,
            },
          ]
        : [];
    },
    highlights: (ctx) => {
      const executed = executedToday(ctx);
      return executed ? [{ playerId: executed.id, tone: 'info', label: 'Executed today' }] : [];
    },
    subject: (ctx) => executedToday(ctx)?.id ?? null,
    answer(ctx) {
      const executed = executedToday(ctx);
      return executed ? characterAnswer(ctx, executed) : { truth: null, options: [] };
    },
  },
};
