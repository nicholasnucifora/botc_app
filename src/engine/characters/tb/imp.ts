import { seatedPlayers } from '../../selectors/players';
import { abilityWorks } from '../../selectors/status';
import type { CharacterModule } from '../types';

/**
 * "Each night*, choose a player: they die. If you kill yourself this way, a Minion becomes the
 * Imp." By day: if the Demon dies, good wins, unless the Scarlet Woman takes over.
 */
export const imp: CharacterModule = {
  id: 'imp',
  dayNotices(ctx) {
    const scarletWoman = seatedPlayers(ctx.state).some(
      (p) => p.alive && p.characterId === 'scarletwoman' && abilityWorks(ctx.state, p.id),
    );
    const takeover = scarletWoman && ctx.aliveNonTravellers >= 5;
    return [
      {
        tone: 'info',
        text: `${ctx.label(ctx.player.id)} is the Demon: if they die today (executed or Slayer), ${takeover ? 'the Scarlet Woman becomes the Demon and the game goes on' : 'good wins'}.`,
      },
    ];
  },
};
