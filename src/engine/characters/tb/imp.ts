import { savedBy } from '../../resolution/kill';
import { hinduNumber } from '../storyteller/hindu';
import { scarletWomanHeir } from '../../resolution/death';
import { alivePlayers } from '../../selectors/life';
import { characterOf } from '../../selectors/players';
import { demonDayNotices, demonKill } from '../demon';
import type { CharacterModule } from '../types';

/**
 * "Each night*, choose a player: they die. If you kill yourself this way, a Minion becomes the
 * Imp." By day: if the Demon dies, good wins, unless the Scarlet Woman takes over.
 */
export const imp: CharacterModule = {
  id: 'imp',
  night: demonKill({
    notices(ctx) {
      if (!ctx.sober || !ctx.actor.alive || hinduNumber(ctx.state)) return [];
      const protection = savedBy(ctx.state, ctx.actor.id, 'demon');
      if (protection)
        return [
          {
            tone: 'info',
            text: 'The Imp is protected. Choosing themself will not pass the Imp to a Minion.',
          },
        ];
      const heir = scarletWomanHeir(ctx.state, ctx.actor.id);
      const minions = alivePlayers(ctx.state).filter(
        (p) => p.id !== ctx.actor.id && characterOf(p)?.team === 'minion',
      );
      return [
        {
          tone: 'info',
          text: `If the Imp kills themself: ${
            heir
              ? `${ctx.label(heir.id)}, the Scarlet Woman, becomes the Imp`
              : minions.length > 0
                ? `a Minion becomes the Imp (${minions.map((p) => p.name).join(' or ')})`
                : 'no living Minion can take over'
          }.`,
        },
      ];
    },
  }),
  dayNotices: demonDayNotices,
};
