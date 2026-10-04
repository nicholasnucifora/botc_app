import type { CharacterModule } from '../types';

/** "…You might register as good & as a Townsfolk or Outsider, even if dead." */
export const spy: CharacterModule = {
  id: 'spy',
  mightRegisterAs: (target) => target.team === 'townsfolk' || target.team === 'outsider',
};
