import type { CharacterModule } from '../types';
import { note } from '../../day/note';
import { whatHappens } from '../../day/outcome';

/** "If you die by execution, your team loses." */
export const saint: CharacterModule = {
  id: 'saint',
  dayNoticesWhen: 'nominations',
  dayNotices(ctx) {
    if (!ctx.executionPossible) return [];
    return [
      ctx.impaired
        ? {
            tone: 'info',
            parts: note`${ctx.impaired}: if they're executed, ${whatHappens(ctx.state, ctx.player, 'execution')}.`,
          }
        : {
            tone: 'warning',
            parts: note`If ${ctx.subject} is executed, ${whatHappens(ctx.state, ctx.player, 'execution')}.`,
          },
    ];
  },
};
