import type { GameEvent } from '../model/events';
import type { GameState, PlayerState } from '../model/state';
import type { CharacterId, PlayerId } from '../model/types';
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

/** The character a player sees when they're handed it: the Drunk sees their Townsfolk. */
export function shownCharacter(player: PlayerState): CharacterId | null {
  return player.believedCharacterId ?? player.characterId;
}

/**
 * Re-rolls, a house rule some groups play with (not in the official rules): a player allowed one
 * can put the character they were just handed back and draw again. They always get one they
 * haven't had, from those still to be handed out (never a Traveller).
 */
function rerollPool(state: GameState, seatIndex: number, had: readonly CharacterId[]) {
  return remaining(state, seatIndex + 1).filter((p) => {
    const shown = shownCharacter(p);
    return p.characterId && !isTraveller(p) && shown !== null && !had.includes(shown);
  });
}

/** How many re-rolls this player has left, given the characters they've put back so far. */
export function rerollsLeft(
  state: GameState,
  playerId: PlayerId,
  putBack: readonly CharacterId[],
): number {
  return Math.max(0, (state.rerollsAllowed[playerId] ?? 0) - putBack.length);
}

/** Whether there's anything left to draw that they haven't had. */
export function canReroll(state: GameState, seatIndex: number, had: readonly CharacterId[]) {
  return rerollPool(state, seatIndex, had).length > 0;
}

/**
 * The player in this seat puts their character back and draws another: one they haven't had
 * (`had`: the one they're holding and any they put back before), from those still to hand out.
 */
export function handOutReroll(
  state: GameState,
  seatIndex: number,
  had: readonly CharacterId[],
  random: () => number = Math.random,
): GameEvent[] {
  const seatPlayer = state.players[state.seats[seatIndex] ?? ''];
  const pool = rerollPool(state, seatIndex, had);
  if (!seatPlayer || pool.length === 0) return [];
  const holder = pool[Math.floor(random() * pool.length)]!;
  return [{ type: 'CharactersSwapped', playerIds: [seatPlayer.id, holder.id] }];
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
