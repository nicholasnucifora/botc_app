import type { CharacterModule } from '../types';
import { note, who } from '../../day/note';

/** "If a player of your alignment is executed, you might be executed instead." */
export const scapegoat: CharacterModule = {
  id: 'scapegoat',
  dayNoticesWhen: 'nominations',
  dayNotices: (ctx) => [
    {
      tone: 'info',
      parts: note`If ${ctx.player.travellerAlignment ? `a ${ctx.player.travellerAlignment}` : 'a same-side'} player is executed, ${who(ctx.player)} might be executed instead (your call).`,
    },
  ],
};
