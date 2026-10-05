import { seatedPlayers } from '../../selectors/players';
import { abilityUsed, abilityWorks } from '../../selectors/status';
import type { CharacterModule } from '../types';

/** "Once per game, during the day, publicly choose a player: if they are the Demon, they die." */
export const slayer: CharacterModule = {
  id: 'slayer',
  dayNotices(ctx) {
    if (abilityUsed(ctx.state, ctx.player.id, 'slayer')) return [];
    const who = ctx.label(ctx.player.id);
    if (!ctx.sober) {
      return [
        {
          tone: 'warning',
          text: `${who} ${ctx.is} the Slayer, but ${ctx.impairment}: their shot does nothing, and it's still used up.`,
        },
      ];
    }
    const recluse = seatedPlayers(ctx.state).find(
      (p) => p.alive && p.characterId === 'recluse' && abilityWorks(ctx.state, p.id),
    );
    return [
      {
        tone: 'info',
        text: `${who} is the Slayer: once per game they can publicly choose a player; if it's the Demon, the Demon dies.${recluse ? ` If they choose the Recluse (${ctx.label(recluse.id)}), the Recluse might die as the Demon (your call).` : ''}`,
      },
    ];
  },
};
