import { abilityStatus, abilityUsed, vortoxWorks } from '../../selectors/status';
import { characterOf } from '../../selectors/players';
import type { DayContext } from '../../day/notices';
import type { CharacterModule } from '../types';

/**
 * What they're told must be false: the Vortox, "Even if they are drunk or poisoned, it must be
 * false." A Barista-sober player still gets the truth.
 */
function toldFalse({ state, player }: DayContext): boolean {
  return (
    !abilityStatus(state, player.id).soberAndHealthy &&
    characterOf(player)?.team === 'townsfolk' &&
    vortoxWorks(state)
  );
}

/**
 * "Each day, you may visit the Storyteller to learn 2 things in private: 1 is true & 1 is
 * false." The Day screen's Savant button suggests statements (see day/savant.ts).
 */
export const savant: CharacterModule = {
  id: 'savant',
  dayNoticesWhen: 'discussion',
  dayNotices: (ctx) => {
    const told = toldFalse(ctx)
      ? '2 false statements: the Vortox is in play'
      : `2 statements (1 true, 1 false${ctx.sober ? '' : `; ${ctx.impairment}, so any 2`})`;
    return [
      {
        tone: 'info',
        text: `${ctx.label(ctx.player.id)} ${ctx.is} the Savant: they may visit you once today for ${told}. Use "Savant visit" for ideas.`,
      },
    ];
  },
};

/** "Once per game, during the day, privately ask the Storyteller any yes/no question." */
export const artist: CharacterModule = {
  id: 'artist',
  dayNoticesWhen: 'discussion',
  dayNotices: (ctx) => {
    if (abilityUsed(ctx.state, ctx.player.id, 'artist')) return [];
    const answer = toldFalse(ctx)
      ? 'The Vortox is in play, so your answer must be false.'
      : ctx.sober
        ? 'Answer truthfully: yes, no, or "I don’t know" if it can’t be answered.'
        : `${ctx.impairment?.replace("they're", "They're")}, so any answer is your call.`;
    return [
      {
        tone: 'info',
        text: `${ctx.label(ctx.player.id)} ${ctx.is} the Artist: once per game they may privately ask you a yes/no question. ${answer} Once they have, tap them to mark it used.`,
      },
    ];
  },
};
