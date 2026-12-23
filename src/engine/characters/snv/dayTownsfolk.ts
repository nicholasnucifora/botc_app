import { knavesPair } from '../storyteller/knaves';
import { abilityUsed, vortoxAffects } from '../../selectors/status';
import type { CharacterModule } from '../types';
import { note } from '../../day/note';
import { canUseFibbin } from '../storyteller/fibbin';

/**
 * "Each day, you may visit the Storyteller to learn 2 things in private: 1 is true & 1 is
 * false." The Day screen's Savant button suggests statements (see day/savant.ts).
 */
export const savant: CharacterModule = {
  id: 'savant',
  dayNoticesWhen: 'discussion',
  dayNotices: (ctx) => {
    const told = knavesPair(ctx.state)
      ? 'a pair of statements. Ask which Storyteller they choose'
      : vortoxAffects(ctx.state, ctx.player)
        ? '2 false statements (the Vortox is in play)'
        : ctx.sober
          ? '2 statements, 1 true and 1 false'
          : `any 2 statements (${ctx.impairment})`;
    return [
      {
        tone: 'info',
        parts: note`${ctx.subject} may visit you today for ${told}. "Savant visit" has ideas.${canUseFibbin(ctx.state, ctx.player) ? ' The Fibbin lets you give two true or two false statements.' : ''}`,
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
    const answer = knavesPair(ctx.state)
      ? 'Ask which Storyteller they choose before answering.'
      : canUseFibbin(ctx.state, ctx.player)
        ? 'You may spend the Fibbin to give an incorrect answer. Otherwise, answer truthfully.'
        : vortoxAffects(ctx.state, ctx.player)
          ? 'The Vortox is in play, so your answer must be false.'
          : ctx.sober
            ? 'Answer truthfully: yes, no, or "I don’t know" if it can’t be answered.'
            : `${ctx.impairment?.replace("they're", "They're")}, so any answer is your call.`;
    return [
      {
        tone: 'info',
        parts: note`${ctx.subject} may ask you one yes/no question in private, once per game. ${answer} Once they have, tap them to mark it used.`,
      },
    ];
  },
};
