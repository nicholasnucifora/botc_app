import type { CharacterModule } from '../types';

/** "You might register as evil & as a Minion or Demon, even if dead." */
export const recluse: CharacterModule = {
  id: 'recluse',
  mightRegisterAlignment: 'evil',
  mightRegisterAs: (target) => target.team === 'minion' || target.team === 'demon',
};
