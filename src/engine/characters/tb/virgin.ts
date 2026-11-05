import { seatedPlayers } from '../../selectors/players';
import { abilityUsed, abilityWorks } from '../../selectors/status';
import type { CharacterModule } from '../types';

/**
 * "The 1st time you are nominated, if the nominator is a Townsfolk, they are executed
 * immediately." Used up by the first nomination whatever happens.
 */
export const virgin: CharacterModule = {
  id: 'virgin',
  dayNoticesWhen: 'nominations',
  dayNotices(ctx) {
    if (ctx.executionToday || abilityUsed(ctx.state, ctx.player.id, 'virgin')) return [];
    const who = ctx.label(ctx.player.id);
    if (!ctx.sober) {
      return [
        {
          tone: 'warning',
          text: `${who} ${ctx.is} the Virgin, but ${ctx.impairment}: nothing happens when they're nominated, and their ability is still used up.`,
        },
      ];
    }
    // Only the dead can't nominate, so only living players matter here.
    const alive = seatedPlayers(ctx.state).filter((p) => p.alive);
    const extras = [
      alive.some((p) => p.characterId === 'spy' && abilityWorks(ctx.state, p.id)) &&
        'The Spy might count as a Townsfolk (your call).',
      alive.some((p) => p.characterId === 'drunk') && "The Drunk doesn't count as a Townsfolk.",
    ].filter(Boolean);
    return [
      {
        tone: 'info',
        text: `${who} is the Virgin: the first time they're nominated, if the nominator is a Townsfolk, the nominator is executed immediately and the day ends. ${extras.join(' ')}`.trim(),
      },
    ];
  },
};
