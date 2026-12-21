import { doomsayerCallers } from '../../day/doomsayer';
import { listOf, named, note } from '../../day/note';
import { appearsAlive, seatedPlayers } from '../../selectors/players';
import type { CharacterModule } from '../types';

/**
 * "If 4 or more players live, each living player may publicly choose (once per game) that a
 * player of their own alignment dies." (Fabled) Who dies is the Storyteller's choice.
 */
export const doomsayer: CharacterModule = {
  id: 'doomsayer',
  tableNotices(state) {
    if (!doomsayerCallers(state).length) return [];
    const used = seatedPlayers(state).filter(
      (p) => appearsAlive(p) && state.doomsayerCalls.some((c) => c.callerId === p.id),
    );
    return [
      {
        tone: 'info',
        parts: note`${named('doomsayer')} · With 4 or more alive, each living player can call publicly once per game. You choose who dies on their team.${used.length ? note` ${listOf(used)} already called.` : ''}`,
        act: { label: 'Someone called the Doomsayer', kind: 'doomsayer' },
      },
    ];
  },
};
