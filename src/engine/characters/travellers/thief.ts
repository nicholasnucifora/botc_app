import { noEffect, reminderFromActor } from '../../night/effects';
import { remindersOn } from '../../selectors/status';
import type { CharacterModule } from '../types';

/** "Each night, choose a player (not yourself): their vote counts negatively tomorrow." */
export const thief: CharacterModule = {
  id: 'thief',
  night: {
    kind: 'choose',
    prompt: 'Choose a player (not yourself). Their vote counts negatively tomorrow.',
    count: 1,
    allowSelf: false,
    resolve(ctx, [target]) {
      if (!ctx.sober) return { summary: noEffect(ctx), events: [] };
      return {
        summary: `${ctx.label(target!)}'s vote counts negatively tomorrow.`,
        events: [reminderFromActor(ctx, target!, 'Negative Vote', 'dusk')],
      };
    },
  },
  dayNoticesWhen: 'nominations',
  dayNotices(ctx) {
    const target = ctx.state.seating.find((id) =>
      remindersOn(ctx.state, id).some(
        (r) => r.label === 'Negative Vote' && r.sourcePlayerId === ctx.player.id,
      ),
    );
    return target
      ? [{ tone: 'info', text: `${ctx.label(target)}'s vote counts negatively today (Thief).` }]
      : [];
  },
};
