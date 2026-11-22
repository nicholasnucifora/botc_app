import { noEffect, reminderFromActor } from '../../night/effects';
import { remindersOn } from '../../selectors/status';
import type { CharacterModule } from '../types';
import { note, who } from '../../day/note';

/** "Each night, choose a player (not yourself): their vote counts as 3 votes tomorrow." */
export const bureaucrat: CharacterModule = {
  id: 'bureaucrat',
  night: {
    kind: 'choose',
    prompt: 'Choose a player (not yourself). Their vote counts as 3 votes tomorrow.',
    count: 1,
    allowSelf: false,
    resolve(ctx, [target]) {
      if (!ctx.sober) return { summary: noEffect(ctx), events: [] };
      return {
        summary: `${ctx.label(target!)}'s vote counts as 3 votes tomorrow.`,
        events: [reminderFromActor(ctx, target!, '3 Votes', 'dusk')],
      };
    },
  },
  dayNoticesWhen: 'nominations',
  dayNotices(ctx) {
    const target = ctx.state.seating.find((id) =>
      remindersOn(ctx.state, id).some(
        (r) => r.label === '3 Votes' && r.sourcePlayerId === ctx.player.id,
      ),
    );
    return target
      ? [
          {
            tone: 'info',
            parts: note`${who(target)}'s vote counts as 3 today (${who(ctx.player)}).`,
          },
        ]
      : [];
  },
};
