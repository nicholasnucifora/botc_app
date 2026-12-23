import { characterAnswer } from '../../night/characterInfo';
import type { NightContext } from '../../night/behaviour';
import { hasAbility } from '../../selectors/status';
import { characterSummary } from '../../selectors/players';
import type { CharacterModule } from '../types';

/** The Butcher can give the Undertaker a choice. Count deaths as they register to the Undertaker. */
function executedToday(ctx: Pick<NightContext, 'state' | 'night'>) {
  return ctx.state.deaths.filter(
    (d) => d.executedAs && d.phase.kind === 'day' && d.phase.day === ctx.night - 1,
  );
}
function chosen(ctx: NightContext) {
  const options = executedToday(ctx);
  const death =
    options.length === 1 ? options[0] : options.find((d) => d.playerId === ctx.subjectId);
  return death && { ...ctx.state.players[death.playerId]!, ...death.executedAs };
}

/** "Each night*, you learn which character died by execution today." */
export const undertaker: CharacterModule = {
  id: 'undertaker',
  // Only after an execution that killed someone (not an exile, nor executing a dead player).
  wakes: ({ state, player, night }) =>
    hasAbility(state, player.id) && executedToday({ state, night }).length > 0,
  night: {
    kind: 'character',
    prompt: 'The player executed today was',
    notices(ctx) {
      const executed = chosen(ctx);
      return executed
        ? [
            {
              tone: 'info',
              text: `Executed today: ${ctx.label(executed.id)}, the ${characterSummary(executed)}.`,
            },
          ]
        : [
            {
              tone: 'info',
              text: 'Two players died by execution. Pick either on the circle and show the Undertaker just that character.',
            },
          ];
    },
    highlights: (ctx) => {
      return executedToday(ctx).map((d) => ({
        playerId: d.playerId,
        tone: 'info' as const,
        label: 'Died by execution',
      }));
    },
    subjects: (ctx) => executedToday(ctx).map((d) => d.playerId),
    subject: (ctx) => chosen(ctx)?.id ?? null,
    answer(ctx) {
      const executed = chosen(ctx);
      return executed ? characterAnswer(ctx, executed) : { truth: null, options: [] };
    },
  },
};
