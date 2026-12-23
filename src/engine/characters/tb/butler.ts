import { noEffect, reminderFromActor } from '../../night/effects';
import { remindersOn } from '../../selectors/status';
import type { CharacterModule } from '../types';
import { note, who, listOf } from '../../day/note';

/** "Each night, choose a player (not yourself): tomorrow, you may only vote if they are voting too." */
export const butler: CharacterModule = {
  id: 'butler',
  night: {
    kind: 'choose',
    prompt: 'Choose your Master (not yourself). Tomorrow you may only vote if they are voting too.',
    count: 1,
    allowSelf: false,
    resolve(ctx, [master]) {
      if (!ctx.sober) return { summary: noEffect(ctx), events: [] };
      return {
        summary: `${ctx.label(master!)} is the Butler's Master tomorrow.`,
        events: [reminderFromActor(ctx, master!, 'Master', 'dusk')],
      };
    },
  },
  dayNoticesWhen: 'nominations',
  dayNotices(ctx) {
    const masters = ctx.state.seating.filter((id) =>
      remindersOn(ctx.state, id).some(
        (r) => r.label === 'Master' && r.sourcePlayerId === ctx.player.id,
      ),
    );
    if (ctx.impaired) {
      return [
        {
          tone: 'info',
          parts: note`${ctx.impaired}: they can really vote freely (they don't know that).`,
        },
      ];
    }
    return [
      {
        tone: 'info',
        parts:
          masters.length > 1
            ? note`${ctx.subject} chose two Masters. Both ${listOf(masters)} must be voting for them to vote.`
            : masters[0]
              ? note`${ctx.subject} may only vote if their Master, ${who(masters[0])}, votes too.`
              : note`${ctx.subject} may only vote if their Master votes too.`,
      },
    ];
  },
};
