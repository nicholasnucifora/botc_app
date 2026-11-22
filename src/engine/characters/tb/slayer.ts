import { seatedPlayers } from '../../selectors/players';
import { abilityUsed, abilityWorks } from '../../selectors/status';
import type { CharacterModule } from '../types';
import { note, who } from '../../day/note';

/** "Once per game, during the day, publicly choose a player: if they are the Demon, they die." */
export const slayer: CharacterModule = {
  id: 'slayer',
  dayNotices(ctx) {
    if (abilityUsed(ctx.state, ctx.player.id, 'slayer')) return [];
    const act = { label: 'Slayer shot', kind: 'slayer' as const, actorId: ctx.player.id };
    if (ctx.impaired) {
      return [
        {
          tone: 'warning',
          parts: note`${ctx.impaired}: their shot does nothing, and it's still used up.`,
          act,
        },
      ];
    }
    const recluse = seatedPlayers(ctx.state).find(
      (p) => p.alive && p.characterId === 'recluse' && abilityWorks(ctx.state, p.id),
    );
    return [
      {
        tone: 'info',
        parts: note`${ctx.subject} can shoot once: if it's the Demon, the Demon dies.${recluse ? note` ${who(recluse)} might die as the Demon (your call).` : []}`,
        act,
      },
    ];
  },
};
