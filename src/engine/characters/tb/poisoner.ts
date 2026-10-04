import { noEffect, reminderFromActor } from '../../night/effects';
import type { CharacterModule } from '../types';

/** "Each night, choose a player: they are poisoned tonight and tomorrow day." */
export const poisoner: CharacterModule = {
  id: 'poisoner',
  night: {
    kind: 'choose',
    prompt: 'Choose a player to poison.',
    count: 1,
    allowSelf: true,
    resolve(ctx, [target]) {
      if (!ctx.sober) return { summary: noEffect(ctx), events: [] };
      return {
        summary: `${ctx.label(target!)} is poisoned tonight and tomorrow (until dusk).`,
        events: [reminderFromActor(ctx, target!, 'Poisoned', 'dusk')],
      };
    },
  },
};
