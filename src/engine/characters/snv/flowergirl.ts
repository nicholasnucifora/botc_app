import { nominationsOn } from '../../day/nominations';
import type { DayFlags, GameState } from '../../model/state';
import type { PlayerId } from '../../model/types';
import { inform, yesNoSuggestions } from '../../night/answers';
import type { NightBehaviour, NightContext, Notice } from '../../night/behaviour';
import { hasAbility } from '../../selectors/status';
import type { CharacterModule } from '../types';

/**
 * What the nominations recorded today say about a flag: who did it (empty if nobody did), and
 * anything that means the app can't be sure.
 */
interface DayRecord {
  /** Nothing was recorded that bears on this. */
  none: boolean;
  doers: PlayerId[];
  /** Says who did it, given their names. */
  did: (names: string) => string;
  /** Says nobody did, when nominations were recorded. */
  nobody: string;
  /** Why "nobody" might be wrong, if it might. */
  caveat?: string;
}

/**
 * A yes/no learned each night about what happened today. Recording nominations on the Day screen
 * works it out; the Storyteller can also mark it by hand (Flowergirl: a Demon voted; Town Crier:
 * a Minion nominated).
 */
export function dayFlagInfo(
  flag: keyof DayFlags,
  prompt: string,
  meaning: [yes: string, no: string],
  /** What was marked, for the brief: [if it happened, if it didn't]. */
  marks: [yes: string, no: string],
  record: (state: GameState, day: number) => DayRecord,
): NightBehaviour {
  const marked = (ctx: NightContext) => ctx.state.dayFlags[ctx.night - 1]?.[flag];
  return {
    kind: 'yesno',
    prompt,
    meaning,
    notices(ctx) {
      const value = marked(ctx);
      const today = record(ctx.state, ctx.night - 1);
      const names = today.doers.map((id) => ctx.label(id)).join(', ');
      const notice = (tone: Notice['tone'], text: string): Notice[] => [{ tone, text }];
      if (today.doers.length > 0) {
        return value === false
          ? notice('warning', `${today.did(names)} But you unmarked it. Check before answering.`)
          : notice('info', today.did(names));
      }
      if (value === true) return notice('info', `You marked on the Day screen: ${marks[0]}.`);
      if (!today.none) {
        return today.caveat
          ? notice('warning', `${today.nobody} ${today.caveat}`)
          : notice('info', today.nobody);
      }
      if (value === false) return notice('info', `You marked on the Day screen: ${marks[1]}.`);
      return notice(
        'warning',
        `Nothing was recorded on the Day screen today, so the app assumes ${marks[1]}. Check before answering.`,
      );
    },
    answer: (ctx) => inform(ctx, { truth: marked(ctx) ?? false, options: [] }, yesNoSuggestions),
  };
}

function demonVotes(state: GameState, day: number): DayRecord {
  const today = nominationsOn(state, day);
  const name = (id: PlayerId) => state.players[id]?.name ?? '?';
  const noVotes = today.filter((n) => n.voterIds.length === 0);
  return {
    none: today.length === 0,
    doers: [...new Set(today.flatMap((n) => n.demonVoterIds))],
    did: (names) => `A Demon voted today, as you recorded: ${names}.`,
    nobody: `You recorded ${count(today.length)}: no Demon among the votes.`,
    ...(noVotes.length > 0 && {
      caveat: `But no votes on ${noVotes
        .map((n) => `${name(n.nominatorId)}'s nomination of ${name(n.nomineeId)}`)
        .join(' or ')}. Check before answering.`,
    }),
  };
}

function count(nominations: number): string {
  return `${nominations} ${nominations === 1 ? 'nomination' : 'nominations'}`;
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
    demonVotes,
  ),
};
