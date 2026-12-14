import { findCharacter } from '../../data/characters';
import type { GameEvent } from '../model/events';
import type { GameState, PlayerState } from '../model/state';
import { startingAlignment, type Alignment, type CharacterId, type PlayerId } from '../model/types';
import { travellerGivenTo, travellersInBag } from './travellers';

/**
 * Handing out characters on the phone instead of drawing tokens from a bag: players come up one
 * at a time, clockwise from the Storyteller (seat 1 first), and each is given a character drawn
 * at random from those not yet handed out. Because seat k gets the k-th draw, every token ends up
 * at the right seat, and only people need moving in the grimoire afterwards.
 *
 * Everyone already holds a character from the bag (dealt at random), so a draw swaps a random
 * not-yet-handed-out character into the seat (a shuffle, one seat at a time). A Traveller that's
 * for someone in particular is already theirs: they're shown it when they come up, and nobody
 * else can draw it. One that's for someone at random is drawn like any other character.
 */

/** The players from this seat onwards (clockwise): the ones still to be handed a character. */
function remaining(state: GameState, seatIndex: number): PlayerState[] {
  return state.seats
    .slice(seatIndex)
    .flatMap((id) => (id && state.players[id] ? [state.players[id]] : []));
}

/** Whether this is a Traveller that was given to them, not a character anyone could draw. */
const wasGiven = (state: GameState, player: PlayerState) =>
  player.characterId !== null && travellerGivenTo(state, player.id) === player.characterId;

/**
 * Which side a token is on: Townsfolk and Outsiders good (the Drunk too), Minions and Demons evil.
 * A Traveller isn't on either until you say so.
 */
function tokenSide(player: PlayerState): Alignment | null {
  const team = player.characterId ? findCharacter(player.characterId)?.team : undefined;
  return team ? startingAlignment(team) : null;
}

/**
 * Another house rule (not in the official rules): someone set to be good (or evil) draws from
 * that side's characters, if any are left. If none are, they get whatever is.
 */
function onTheirSide(state: GameState, playerId: PlayerId, pool: PlayerState[]): PlayerState[] {
  const side = state.drawSide[playerId];
  if (!side) return pool;
  const theirs = pool.filter((p) => tokenSide(p) === side);
  return theirs.length > 0 ? theirs : pool;
}

/**
 * Gives the player in this seat a random character not yet handed out, or the Traveller that's
 * for them.
 */
export function handOutDraw(
  state: GameState,
  seatIndex: number,
  random: () => number = Math.random,
): GameEvent[] {
  const seatPlayer = state.players[state.seats[seatIndex] ?? ''];
  if (!seatPlayer || wasGiven(state, seatPlayer)) return [];
  const pool = onTheirSide(
    state,
    seatPlayer.id,
    remaining(state, seatIndex).filter((p) => p.characterId && !wasGiven(state, p)),
  );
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
 * haven't had, from those still to be handed out (never a Traveller that's for someone else), and
 * from their side if they've been set to one. Someone who was given a Traveller keeps it.
 */
function rerollPool(state: GameState, seatIndex: number, had: readonly CharacterId[]) {
  const seatPlayer = state.players[state.seats[seatIndex] ?? ''];
  if (!seatPlayer || wasGiven(state, seatPlayer)) return [];
  const pool = remaining(state, seatIndex + 1).filter((p) => {
    const shown = shownCharacter(p);
    return p.characterId && !wasGiven(state, p) && shown !== null && !had.includes(shown);
  });
  return onTheirSide(state, seatPlayer.id, pool);
}

/** How many re-rolls this player has left, given the characters they've put back so far. */
export function rerollsLeft(
  state: GameState,
  playerId: PlayerId,
  putBack: readonly CharacterId[],
): number {
  if (travellerGivenTo(state, playerId)) return 0;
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

/** What someone was shown when they were handed their character. */
export interface Shown {
  characterId: CharacterId;
  /** The side a Traveller was told they're on, if you'd decided. */
  alignment: Alignment | null;
}

/** What the player in this seat sees: what they were handed, and (for a Traveller) their side. */
export function shownTo(state: GameState, seatIndex: number): Shown | null {
  const player = state.players[state.seats[seatIndex] ?? ''];
  const characterId = player ? shownCharacter(player) : null;
  return player && characterId ? { characterId, alignment: player.travellerAlignment } : null;
}

/**
 * Whether handing out can carry on from this seat: everyone before it has seen a character, and
 * everyone who has still has that one. If not, something's been changed part-way through (who a
 * Traveller's for, say), so it has to start again.
 */
export function canCarryOn(
  state: GameState,
  seatIndex: number,
  shown: Readonly<Record<PlayerId, Shown>>,
): boolean {
  return (
    state.seats.slice(0, seatIndex).every((id) => id !== null && shown[id] !== undefined) &&
    Object.entries(shown).every(([id, { characterId }]) => {
      const player = state.players[id];
      return player !== undefined && shownCharacter(player) === characterId;
    })
  );
}

/** The Travellers still to be handed out from this seat onwards. */
export function travellersLeft(state: GameState, seatIndex: number): CharacterId[] {
  const left = new Set(remaining(state, seatIndex).map((p) => p.characterId));
  return travellersInBag(state)
    .map((t) => t.id)
    .filter((id) => left.has(id));
}
