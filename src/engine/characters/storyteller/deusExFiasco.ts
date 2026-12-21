import { named, note } from '../../day/note';
import type { GameState } from '../../model/state';
import type { NightBehaviour, NightContext } from '../../night/behaviour';
import { aliveCount } from '../../selectors/life';
import { hasStorytellerCharacter } from '../../selectors/storyteller';
import type { CharacterModule } from '../types';

const id = 'deusexfiasco';
const admission = 'Tell everyone “I made a mistake and corrected it.” Keep the details private.';

/** Only restrict new picks. Games saved before the rule was enforced must still replay. */
export function canAddFabled(state: GameState, characterId: string) {
  return characterId !== id || state.phase.kind === 'setup';
}

export function fiascoAtStart(state: GameState) {
  return state.phase.kind === 'setup' && hasStorytellerCharacter(state, id);
}

export const deusExFiasco: CharacterModule = {
  id,
  tableNotices: (state) => {
    if (state.fiascoReminder === 'hidden') return [];
    const corrected = state.fiascoReminder === 'announce';
    const text = corrected
      ? admission
      : 'At least once this game, make a mistake, fix it and tell everyone you fixed it. Accidents count.';
    return [
      {
        tone: corrected ? 'warning' : 'info',
        parts: note`${named(id)} · ${text}`,
        mark: {
          label: corrected ? 'Announced · Hide reminder' : 'Hide for this game',
          events: () => [{ type: 'FiascoReminderSet', mode: 'hidden' }],
        },
      },
    ];
  },
};

/** A cue at the answer, never a reason to change the answer suggested by the rules. */
export function fiascoAtNight(
  state: GameState,
  step: NightBehaviour | 'dawn' | undefined,
  ctx?: NightContext,
) {
  if (
    state.phase.kind !== 'night' ||
    !hasStorytellerCharacter(state, id) ||
    state.fiascoReminder === 'hidden'
  )
    return null;
  if (step === 'dawn') {
    const corrected = state.fiascoReminder === 'announce';
    const text = corrected
      ? admission
      : aliveCount(state, { travellers: false }) <= 3
        ? 'This could be the last day. If you still need a mistake, make a small one, correct it and admit it publicly.'
        : 'If you fixed a mistake, tell the group now. Keep the details private.';
    return { text, canDefer: false };
  }
  if (state.fiascoReminder === 'announce' || !step || !ctx?.sober || ctx.falseInfo) return null;
  if (
    step.kind === 'choose'
      ? !step.givesInfo
      : !['number', 'yesno', 'players', 'character', 'oneOfTwo'].includes(step.kind)
  )
    return null;
  return {
    text: 'Make at least one mistake this game. You could signal a wrong answer, correct it here and admit the mistake at dawn.',
    canDefer: true,
  };
}
