import { hasAbility } from '../../selectors/status';
import type { CharacterModule } from '../types';
import { dayFlagInfo } from './flowergirl';

/** "Each night*, you learn if a Minion nominated today." Calling for an exile doesn't count. */
export const towncrier: CharacterModule = {
  id: 'towncrier',
  wakes: ({ state, player, night }) => night > 1 && hasAbility(state, player.id),
  night: dayFlagInfo(
    'minionNominated',
    'Did a Minion nominate today?',
    ['Yes: a Minion nominated today.', 'No: no Minion nominated today.'],
    ['a Minion nominated', 'no Minion nominated'],
  ),
};
