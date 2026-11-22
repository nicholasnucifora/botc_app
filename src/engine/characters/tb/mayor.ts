import { aliveCount } from '../../selectors/life';
import type { CharacterModule } from '../types';
import { note } from '../../day/note';

/**
 * "If only 3 players live & no execution occurs, your team wins. If you die at night, another
 * player might die instead." Travellers count towards the 3.
 */
export const mayor: CharacterModule = {
  id: 'mayor',
  dayNoticesWhen: 'nominations',
  dayNotices(ctx) {
    const alive = aliveCount(ctx.state, { travellers: true });
    if (alive > 4 || ctx.executionToday) return [];
    return [
      ctx.impaired
        ? { tone: 'info', parts: note`${ctx.impaired}: no Mayor win today.` }
        : {
            tone: 'warning',
            parts: note`If 3 are alive and nobody is executed today, good wins at dusk (${ctx.subject}). ${alive} alive now, Travellers too.`,
          },
    ];
  },
};
