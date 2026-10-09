import type { DayFlags } from '../../model/state';
import { inform, yesNoSuggestions } from '../../night/answers';
import type { NightBehaviour, NightContext } from '../../night/behaviour';
import { hasAbility } from '../../selectors/status';
import type { CharacterModule } from '../types';

/**
 * A yes/no learned each night about what happened today, which the Storyteller notes on the
 * Day screen (Flowergirl: a Demon voted; Town Crier: a Minion nominated).
 */
export function dayFlagInfo(
  flag: keyof DayFlags,
  prompt: string,
  meaning: [yes: string, no: string],
  /** What was marked, for the brief: [if it happened, if it didn't]. */
  marks: [yes: string, no: string],
): NightBehaviour {
  const marked = (ctx: NightContext) => ctx.state.dayFlags[ctx.night - 1]?.[flag];
  return {
    kind: 'yesno',
    prompt,
    meaning,
    notices(ctx) {
      const value = marked(ctx);
      return [
        value === undefined
          ? {
              tone: 'warning',
              text: `Nothing was marked on the Day screen today, so the app assumes ${marks[1]}. Check before answering.`,
            }
          : {
              tone: 'info',
              text: `You marked on the Day screen: ${value ? marks[0] : marks[1]}.`,
            },
      ];
    },
    answer: (ctx) => inform(ctx, { truth: marked(ctx) ?? false, options: [] }, yesNoSuggestions),
  };
}

/** "Each night*, you learn if a Demon voted today." Exile votes don't count. */
export const flowergirl: CharacterModule = {
  id: 'flowergirl',
  wakes: ({ state, player, night }) => night > 1 && hasAbility(state, player.id),
  night: dayFlagInfo(
    'demonVoted',
    'Did a Demon vote today?',
    ['Yes: a Demon voted today.', 'No: no Demon voted today.'],
    ['a Demon voted', 'no Demon voted'],
  ),
};
