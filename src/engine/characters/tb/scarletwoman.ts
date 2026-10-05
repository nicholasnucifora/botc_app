import type { CharacterModule } from '../types';

/**
 * "If there are 5 or more players alive & the Demon dies, you become the Demon. (Travellers
 * don't count.)"
 */
export const scarletwoman: CharacterModule = {
  id: 'scarletwoman',
  dayNotices(ctx) {
    if (!ctx.sober) return [];
    const n = ctx.aliveNonTravellers;
    return [
      {
        tone: 'info',
        text:
          n >= 5
            ? `If the Demon dies today, ${ctx.label(ctx.player.id)} (Scarlet Woman) becomes the Demon: ${n} players alive, not counting Travellers.`
            : `Only ${n} players alive (not counting Travellers): if the Demon dies, the Scarlet Woman can't take over.`,
      },
    ];
  },
};
