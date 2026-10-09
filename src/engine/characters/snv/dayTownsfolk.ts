import { abilityUsed } from '../../selectors/status';
import type { CharacterModule } from '../types';

/**
 * "Each day, you may visit the Storyteller to learn 2 things in private: 1 is true & 1 is
 * false." The Day screen's Savant button suggests statements (see day/savant.ts).
 */
export const savant: CharacterModule = {
  id: 'savant',
  dayNotices: (ctx) => [
    {
      tone: 'info',
      text: `${ctx.label(ctx.player.id)} ${ctx.is} the Savant: they may visit you once today for 2 statements (1 true, 1 false${ctx.sober ? '' : `; ${ctx.impairment}, so any 2`}). Use the Savant button for ideas.`,
    },
  ],
};

/** "Once per game, during the day, privately ask the Storyteller any yes/no question." */
export const artist: CharacterModule = {
  id: 'artist',
  dayNotices: (ctx) =>
    abilityUsed(ctx.state, ctx.player.id, 'artist')
      ? []
      : [
          {
            tone: 'info',
            text: `${ctx.label(ctx.player.id)} ${ctx.is} the Artist: once per game they may privately ask you a yes/no question. Use the Artist button to record it.`,
          },
        ],
};
