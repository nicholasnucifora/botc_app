import { aliveCount } from '../../selectors/life';
import type { CharacterModule } from '../types';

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
            text: 'Doomsayer: any living player may (once) call for a death. You choose a player of their alignment: record it with "Someone died".',
          },
        ]
      : [],
};
