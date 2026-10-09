import type { GameState, PlayerState } from '../../../engine/model/state';
import type { CharacterId } from '../../../engine/model/types';

/** Living players with this ability (believed, or gained by the Philosopher). */
export function holders(state: GameState, characterId: CharacterId): PlayerState[] {
  return state.seating
    .map((id) => state.players[id]!)
    .filter((p) => p.alive && (p.gainedAbility ?? p.believedCharacterId) === characterId);
}

/** The Juggler can guess on their first day only. */
export function jugglerCanGuess(state: GameState, juggler: PlayerState, day: number): boolean {
  return !state.jugglerGuesses.some((g) => g.jugglerId === juggler.id && g.day < day);
}
