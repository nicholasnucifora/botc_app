import type { CharacterModule } from '../types';
import { note, who } from '../../day/note';

/**
 * "You must use a vote token to vote. If a dead player gives you theirs, you learn their
 * alignment. You are sober & healthy."
 */
export const beggar: CharacterModule = {
  id: 'beggar',
  dayNoticesWhen: 'nominations',
  dayNotices: (ctx) => [
    {
      tone: 'info',
      parts: note`${who(ctx.player)} needs a vote token to vote. If a dead player gives them theirs, they learn that player's alignment.`,
    },
  ],
};
