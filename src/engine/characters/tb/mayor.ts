import { vortoxWorks } from '../../selectors/status';
import { alignmentOf } from '../../selectors/players';
import { duskWin, twinsBlockGood } from '../../resolution/wins';
import { livingCounts } from '../../selectors/life';
import type { CharacterModule } from '../types';
import { continues, ends, note, wins } from '../../day/note';

/**
 * "If only 3 players live & no execution occurs, your team wins. If you die at night, another
 * player might die instead." Travellers count towards the 3.
 */
export const mayor: CharacterModule = {
  id: 'mayor',
  dayNoticesWhen: 'nominations',
  dayNotices(ctx) {
    // Travellers count for the Mayor (rules §6).
    const alive = livingCounts(ctx.state, 'ability').alive;
    if (alive < 3 || alive > 4 || ctx.executionToday) return [];
    const team = alignmentOf(ctx.player) ?? 'good';
    const win = ctx.state.phase.kind === 'day' ? duskWin(ctx.state, ctx.state.phase.day) : null;
    if (ctx.impaired) {
      return alive === 3 && !win
        ? [
            {
              tone: 'info',
              parts: note`${ctx.impaired}: if nobody is executed today, ${continues('the game continues')} (no Mayor win).`,
            },
          ]
        : [];
    }
    if ((team === 'good' && twinsBlockGood(ctx.state)) || (alive === 3 && win?.winner !== team))
      return [];
    return [
      alive === 3
        ? {
            tone: 'warning',
            parts: note`Only 3 alive${alive !== livingCounts(ctx.state, 'win').alive ? ' for the Mayor (the Zombuul counts as dead)' : ''}: if nobody is executed today, at dusk ${ends(wins(team))} (${ctx.subject}).${team === 'good' && vortoxWorks(ctx.state) ? ' The Mayor and Vortox trigger together. Good wins the tie.' : ''}`,
          }
        : {
            tone: 'info',
            parts: note`If only 3 are alive at dusk and nobody was executed today, ${ends(wins(team))} (${ctx.subject}). ${alive} alive now, Travellers count.`,
          },
    ];
  },
};
