import type { GameEvent } from '../model/events';
import type { GameState } from '../model/state';
import type { Alignment } from '../model/types';
import { replay } from '../reducer';

/** One seat for test games: [name, character, drunk's believed character or traveller side]. */
export type SeatSpec = [name: string, characterId: string, extra?: string];

/**
 * Builds a game from a compact seat list (clockwise from seat 1). Player ids are the lowercase
 * names (plus "-<seat>" if a name repeats), so tests can refer to them directly.
 */
export function seatEvents(seats: readonly SeatSpec[]): GameEvent[] {
  const events: GameEvent[] = [
    { type: 'GameCreated', gameId: 'test', scriptId: 'trouble-brewing' },
  ];
  const used = new Set<string>();
  seats.forEach(([name, characterId, extra], seatIndex) => {
    const base = name.toLowerCase();
    const playerId = used.has(base) ? `${base}-${seatIndex + 1}` : base;
    used.add(playerId);
    events.push({ type: 'PlayerSeated', playerId, name, seatIndex });
    if (!characterId) return;
    events.push({ type: 'CharacterAssigned', playerId, characterId });
    if (characterId === 'drunk' && extra) {
      events.push({ type: 'DrunkCharacterChosen', playerId, believedCharacterId: extra });
    } else if (extra === 'good' || extra === 'evil') {
      events.push({ type: 'TravellerAlignmentSet', playerId, alignment: extra as Alignment });
    }
  });
  return events;
}

export function buildGame(seats: readonly SeatSpec[], extra: GameEvent[] = []): GameState {
  return replay([...seatEvents(seats), ...extra]);
}
