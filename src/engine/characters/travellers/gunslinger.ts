import type { CharacterModule } from '../types';
import { note, who } from '../../day/note';

/** "Each day, after the 1st vote has been tallied, you may choose a player that voted: they die." */
export const gunslinger: CharacterModule = {
  id: 'gunslinger',
  dayNoticesWhen: 'nominations',
  dayNotices: (ctx) => [
    {
      tone: 'info',
      parts: note`After the first vote is tallied, ${who(ctx.player)} may choose a player who voted: they die.`,
      act: { label: 'Gunslinger shot', kind: 'gunslinger' as const, actorId: ctx.player.id },
    },
  ],
};
