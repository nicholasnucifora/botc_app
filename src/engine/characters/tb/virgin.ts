import { seatedPlayers } from '../../selectors/players';
import type { CharacterModule } from '../types';

/**
 * "The 1st time you are nominated, if the nominator is a Townsfolk, they are executed
 * immediately." Used up by the first nomination whatever happens.
 */
export const virgin: CharacterModule = {
  id: 'virgin',
  dayNotices(ctx) {
    if (ctx.hasReminder(ctx.player.id, 'virgin', 'No Ability')) return [];
    const who = ctx.label(ctx.player.id);
    if (!ctx.sober) {
      return [
        {
          tone: 'warning',
          text: `${who} ${ctx.is} the Virgin, but ${ctx.impairment}: nothing happens when they're nominated, and their ability is still used up.`,
        },
      ];
    }
    const players = seatedPlayers(ctx.state);
    const extras = [
      players.some((p) => p.characterId === 'spy') &&
        'The Spy might count as a Townsfolk (your call).',
      players.some((p) => p.characterId === 'drunk') && "The Drunk doesn't count as a Townsfolk.",
    ].filter(Boolean);
    return [
      {
        tone: 'info',
        text: `${who} is the Virgin: the first time they're nominated, if the nominator is a Townsfolk, the nominator is executed immediately and the day ends. ${extras.join(' ')}`.trim(),
      },
    ];
  },
};
