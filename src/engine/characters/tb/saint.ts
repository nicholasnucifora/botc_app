import type { CharacterModule } from '../types';
import { note } from '../../day/note';

/** "If you die by execution, your team loses." */
export const saint: CharacterModule = {
  id: 'saint',
  dayNoticesWhen: 'nominations',
  dayNotices(ctx) {
    if (ctx.executionToday) return [];
    return [
      ctx.impaired
        ? {
            tone: 'info',
            parts: note`${ctx.impaired}: executing them today doesn't lose the game.`,
          }
        : { tone: 'warning', parts: note`If ${ctx.subject} is executed, evil wins.` },
    ];
  },
};
