import { noEffect, reminderFromActor } from '../../night/effects';
import { remindersOn } from '../../selectors/status';
import type { CharacterModule } from '../types';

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
    const who = ctx.label(ctx.player.id);
    if (!ctx.sober) {
      return [
        {
          tone: 'info',
          text: `${who} is the Butler, but ${ctx.impairment}: they can really vote freely (they don't know that).`,
        },
      ];
    }
    return [
      {
        tone: 'info',
        text: master
          ? `${who} is the Butler: they may only vote if their Master, ${ctx.label(master)}, votes too.`
          : `${who} is the Butler: they may only vote if their Master votes too.`,
      },
    ];
  },
};
