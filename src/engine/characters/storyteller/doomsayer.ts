import { aliveCount } from '../../selectors/life';
import type { CharacterModule } from '../types';
import { note, role } from '../../day/note';

/**
 * "If 4 or more players live, each living player may publicly choose (once per game) that a
 * player of their own alignment dies." (Fabled) Who dies is the Storyteller's choice.
 */
export const doomsayer: CharacterModule = {
  id: 'doomsayer',
  tableNotices: (state) =>
    aliveCount(state, { travellers: true }) >= 4
      ? [
          {
            tone: 'info',
            parts: note`${role('doomsayer')} Any living player may (once) call for a death: you choose a player of their alignment.`,
            act: { label: 'Someone died', kind: 'death' as const },
          },
        ]
      : [],
};
