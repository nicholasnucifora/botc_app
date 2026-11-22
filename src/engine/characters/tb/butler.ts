import { noEffect, reminderFromActor } from '../../night/effects';
import { remindersOn } from '../../selectors/status';
import type { CharacterModule } from '../types';
import { note, who } from '../../day/note';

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
    const master = ctx.state.seating.find((id) =>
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
        parts: master
          ? note`${ctx.subject} may only vote if their Master, ${who(master)}, votes too.`
          : note`${ctx.subject} may only vote if their Master votes too.`,
      },
    ];
  },
};
