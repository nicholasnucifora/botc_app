import { getCharacter } from '../../data/characters';
import type { GameEvent } from '../model/events';
import type { GameState, PlayerState } from '../model/state';
import type { PlayerId } from '../model/types';
import { aliveCount } from '../selectors/life';
import { characterOf, playerLabel, seatedPlayers } from '../selectors/players';
import { abilityWorks } from '../selectors/status';
import type { Line } from './decisions';

/** The Scarlet Woman needs this many living players (not Travellers) when the Demon dies. */
export const SCARLET_WOMAN_MIN_ALIVE = 5;

export function isDemon(player: PlayerState): boolean {
  return characterOf(player)?.team === 'demon';
}

/**
 * Who takes over if this Demon dies now: the Scarlet Woman, if she's alive, sober and healthy
 * and 5+ non-Travellers are alive just before the death (rules §4.5). Pass the state before
 * the death.
 */
export function scarletWomanHeir(before: GameState, demonId: PlayerId): PlayerState | null {
  if (aliveCount(before, { travellers: false }) < SCARLET_WOMAN_MIN_ALIVE) return null;
  return (
    seatedPlayers(before).find(
      (p) =>
        p.id !== demonId &&
        p.alive &&
        p.characterId === 'scarletwoman' &&
        abilityWorks(before, p.id),
    ) ?? null
  );
}

/** What else happens when a player dies, beyond the death itself. */
export interface Aftermath {
  events: GameEvent[];
  lines: Line[];
}

/**
 * The consequences of a death (pass the state before it): if the Demon dies, the Scarlet Woman
 * may become the Demon. Whether the game ends is worked out afterwards (see wins.ts).
 */
export function deathAftermath(before: GameState, dyingId: PlayerId): Aftermath {
  const dying = before.players[dyingId];
  if (!dying?.alive || !isDemon(dying)) return { events: [], lines: [] };
  const otherDemon = seatedPlayers(before).some((p) => p.id !== dyingId && p.alive && isDemon(p));
  if (otherDemon) return { events: [], lines: [] };

  const label = (id: PlayerId) => playerLabel(before, id);
  const heir = scarletWomanHeir(before, dyingId);
  const alive = aliveCount(before, { travellers: false });
  if (heir) {
    const demonName = getCharacter(dying.characterId!).name;
    return {
      events: [
        {
          type: 'CharacterChanged',
          playerId: heir.id,
          characterId: dying.characterId!,
          cause: 'scarletwoman',
        },
      ],
      lines: [
        {
          tone: 'warning',
          text: `${label(heir.id)}, the Scarlet Woman, becomes the ${demonName} (${alive} players were alive, not counting Travellers). The game goes on: they're told tonight.`,
        },
      ],
    };
  }

  const scarletWoman = seatedPlayers(before).find(
    (p) => p.alive && p.characterId === 'scarletwoman',
  );
  if (!scarletWoman) return { events: [], lines: [] };
  return {
    events: [],
    lines: [
      {
        tone: 'info',
        text:
          alive < SCARLET_WOMAN_MIN_ALIVE
            ? `Only ${alive} players were alive (not counting Travellers), so the Scarlet Woman (${label(scarletWoman.id)}) can't take over.`
            : `The Scarlet Woman (${label(scarletWoman.id)}) is drunk or poisoned, so she can't take over.`,
      },
    ],
  };
}
