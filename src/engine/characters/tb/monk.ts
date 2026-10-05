import { noEffect, reminderFromActor } from '../../night/effects';
import type { CharacterModule } from '../types';

/** "Each night*, choose a player (not yourself): they are safe from the Demon tonight." */
export const monk: CharacterModule = {
  id: 'monk',
  night: {
    kind: 'choose',
    prompt: 'Choose a player (not yourself). They are safe from the Demon tonight.',
    count: 1,
    allowSelf: false,
    resolve(ctx, [target]) {
      if (!ctx.sober) return { summary: noEffect(ctx), events: [] };
      return {
        summary: `${ctx.label(target!)} is safe from the Demon tonight.`,
        events: [reminderFromActor(ctx, target!, 'Safe', 'dawn')],
      };
    },
  },
};
