import { named, note } from '../../day/note';
import { butcherTurn } from '../../day/nominations';
import { executionOn } from '../../selectors/life';
import type { CharacterModule } from '../types';

export const ventriloquist: CharacterModule = {
  id: 'ventriloquist',
  tableNotices(state) {
    if (
      state.phase.kind !== 'day' ||
      !state.nominationsOpen ||
      (executionOn(state, state.phase.day) && !butcherTurn(state))
    )
      return [];
    return [
      {
        tone: 'info',
        parts: note`${named('ventriloquist')} · Listen for a nominee who seriously claims a different character before voting ends. You may let them survive execution today.`,
      },
    ];
  },
};
