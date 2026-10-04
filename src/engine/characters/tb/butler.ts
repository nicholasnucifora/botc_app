import { noEffect, reminderFromActor } from '../../night/effects';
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
};
