import { canDonate, beggarTokens, tracksNominations } from '../../day/nominations';
import type { CharacterModule } from '../types';
import { note, who } from '../../day/note';

/**
 * "You must use a vote token to vote. If a dead player gives you theirs, you learn their
 * alignment. You are sober & healthy."
 */
export const beggar: CharacterModule = {
  id: 'beggar',
  dayNotices({ state, player }) {
    const donors = state.seating.some((id) => canDonate(state, player.id, id));
    if (!donors && !state.nominationsOpen) return [];
    const tokens = beggarTokens(state, player.id);
    const manual = state.nominationsOpen && !tracksNominations(state);
    return [
      {
        tone: 'info',
        parts: note`${who(player)} has ${String(tokens)} vote ${tokens === 1 ? 'token' : 'tokens'}. A dead player can offer theirs. Tell the Beggar the donor’s alignment privately.`,
        ...(donors && {
          act: { kind: 'beggar' as const, actorId: player.id, label: 'Give vote token' },
        }),
        ...(manual &&
          tokens > 0 && {
            mark: {
              label: 'Spend token',
              events: () => [{ type: 'BeggarVoted', beggarId: player.id }],
            },
          }),
      },
    ];
  },
};
