import { noEffect, reminderFromActor } from '../../night/effects';
import type { CharacterModule } from '../types';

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
};
