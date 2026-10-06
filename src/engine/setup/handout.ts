import type { GameEvent } from '../model/events';
import type { GameState, PlayerState } from '../model/state';
import { isTraveller } from '../selectors/players';

/**
 * Handing out characters on the phone instead of drawing tokens from a bag: players come up one
 * at a time, clockwise from the Storyteller (seat 1 first), and each is given a character drawn
 * at random from those not yet handed out. Because seat k gets the k-th draw, every token ends up
 * at the right seat, and only people need moving in the grimoire afterwards.
 *
 * Everyone already holds a character from the bag (dealt at random), so a draw swaps a random
 * not-yet-handed-out character into the seat (a shuffle, one seat at a time). Travellers choose
 * their own character, so Traveller tokens are never drawn: a Traveller's seat is skipped and
 * given a Traveller token instead.
 */

/** The players from this seat onwards (clockwise): the ones still to be handed a character. */
function remaining(state: GameState, seatIndex: number): PlayerState[] {
  return state.seats
    .slice(seatIndex)
    .flatMap((id) => (id && state.players[id] ? [state.players[id]] : []));
}

/** Gives the player in this seat a random character not yet handed out. */
export function handOutDraw(
  state: GameState,
  seatIndex: number,
  random: () => number = Math.random,
): GameEvent[] {
  const seatPlayer = state.players[state.seats[seatIndex] ?? ''];
  if (!seatPlayer) return [];
  const pool = remaining(state, seatIndex).filter((p) => p.characterId && !isTraveller(p));
  if (pool.length === 0) return [];
  const holder = pool[Math.floor(random() * pool.length)]!;
  return holder.id === seatPlayer.id
    ? []
    : [{ type: 'CharactersSwapped', playerIds: [seatPlayer.id, holder.id] }];
}

/** How many Traveller tokens are still to be handed out from this seat onwards. */
export function travellerTokensLeft(state: GameState, seatIndex: number): number {
  return remaining(state, seatIndex).filter(isTraveller).length;
}

/** A Traveller sits here: give this seat one of the Traveller tokens still to be handed out. */
export function handOutTraveller(state: GameState, seatIndex: number): GameEvent[] {
  const seatPlayer = state.players[state.seats[seatIndex] ?? ''];
  if (!seatPlayer || isTraveller(seatPlayer)) return [];
  const holder = remaining(state, seatIndex).find(isTraveller);
  return holder ? [{ type: 'CharactersSwapped', playerIds: [seatPlayer.id, holder.id] }] : [];
}
