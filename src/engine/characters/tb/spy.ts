import type { CharacterModule } from '../types';

/** "…You might register as good & as a Townsfolk or Outsider, even if dead." */
export const spy: CharacterModule = {
  id: 'spy',
  mightRegisterAlignment: 'good',
  mightRegisterAs: (target) => target.team === 'townsfolk' || target.team === 'outsider',
  night: { kind: 'grimoire' },
};
