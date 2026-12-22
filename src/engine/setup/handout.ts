import { revolutionaryPair, revolutionaryProblem } from '../characters/storyteller/revolutionary';
import { hiddenIdentities, hasStorytellerCharacter } from '../selectors/storyteller';
import { alignmentOf, isTraveller } from '../selectors/players';
import { findCharacter } from '../../data/characters';
import type { GameEvent } from '../model/events';
import type { GameState, PlayerState } from '../model/state';
import { startingAlignment, type Alignment, type CharacterId, type PlayerId } from '../model/types';
import type { SetupIssue } from './issues';
import { travellerGivenTo, travellersInBag } from './travellers';

/**
 * When drawing from the bag, the Revolutionary pair goes first. Both draws must match, whether random or chosen.
 * Everyone else draws clockwise from the Storyteller, skipping the pair. The draw
 * index follows that order and never changes physical seats.
 *
 * Everyone already holds a character from the bag (dealt at random), so a draw swaps a random
 * not-yet-handed-out character into the seat (a shuffle, one seat at a time). A Traveller that's
 * for someone in particular is already theirs: they're shown it when they come up, and nobody
 * else can draw it. One that's for someone at random is drawn like any other character.
 */

/** Gardener has already assigned every character, even those of a Revolutionary pair. */
export function assignedByGardener(state: GameState) {
  return hasStorytellerCharacter(state, 'gardener');
}

/** Both modes put the tokens straight into the grimoire. Only Gardener can reveal them. */
export function fixedAssignments(state: GameState) {
  return assignedByGardener(state) || hiddenIdentities(state);
}

/** A fixed reveal needs valid seats and assignments up front. Night prep can wait. */
export function readyForHandout(state: GameState, issues: readonly SetupIssue[]) {
  if (hiddenIdentities(state)) return false;
  const fixed = assignedByGardener(state);
  return (
    state.seats.length > 0 &&
    state.seats.every((id) => id && state.players[id]?.characterId) &&
    !issues.some(
      (i) => i.severity === 'error' && (i.section === 'bag' || (fixed && i.section === 'grimoire')),
    )
  );
}

/** A Gardener reassigns a reserved Traveller from their seat, never by dragging another role over them. */
export function placeToken(state: GameState, a: PlayerId, b: PlayerId): GameEvent[] {
  if (fixedAssignments(state) && (travellerGivenTo(state, a) || travellerGivenTo(state, b)))
    return [];
  return [{ type: 'CharactersSwapped', playerIds: [a, b] }];
}

export function drawingPair(state: GameState) {
  return fixedAssignments(state) ? null : revolutionaryPair(state);
}

/** Only a pair drawing from the bag goes out of order. */
export function handoutOrder(state: GameState) {
  const pair = drawingPair(state);
  return pair ? [...pair, ...state.seats.filter((id) => !id || !pair.includes(id))] : state.seats;
}

/** The players from this seat onwards (clockwise): the ones still to be handed a character. */
function remaining(state: GameState, seatIndex: number): PlayerState[] {
  return handoutOrder(state)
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

/** The pair makes one decision. Keep earlier seat preferences for a change of pair. */
export function individualDrawSide(state: GameState, id: string) {
  return fixedAssignments(state) || revolutionaryPair(state)?.includes(id)
    ? undefined
    : state.drawSide[id];
}

/**
 * Another house rule (not in the official rules): someone set to be good (or evil) draws from
 * that side's characters, if any are left. If none are, they get whatever is.
 */
function onTheirSide(state: GameState, playerId: PlayerId, pool: PlayerState[]): PlayerState[] {
  const side = individualDrawSide(state, playerId);
  if (!side) return pool;
  const theirs = pool.filter((p) => tokenSide(p) === side);
  return theirs.length > 0 ? theirs : pool;
}

/** Who can supply a token for a particular Revolutionary, respecting reserved Travellers. */
function eligibleHolders(state: GameState, id: string) {
  const fixed = travellerGivenTo(state, id);
  return remaining(state, 0).filter(
    (p) => p.characterId && (fixed ? p.id === id : !wasGiven(state, p)),
  );
}

/** A reserved Traveller only goes to their owner. A Traveller whose team has not
 * been set yet can still make either draw possible during setup. */
function firstTokens(state: GameState, side: Alignment) {
  const pair = revolutionaryPair(state);
  if (!pair) return [];
  const fits = (p: PlayerState) => alignmentOf(p) === side || (isTraveller(p) && !alignmentOf(p));
  const partners = eligibleHolders(state, pair[1]).filter(fits);
  return eligibleHolders(state, pair[0]).filter(
    (p) => fits(p) && partners.some((q) => q.id !== p.id),
  );
}

export function pairDrawOptions(state: GameState) {
  const good = firstTokens(state, 'good').length > 0;
  const evil = firstTokens(state, 'evil').length > 0;
  return { random: good || evil, good, evil };
}

function pairPool(state: GameState, index: number, pool: PlayerState[]) {
  const pair = revolutionaryPair(state);
  if (!pair || index > 1) return pool;
  const draw = state.revolutionaryDraw;
  if (!draw) return [];
  const side = alignmentOf(state.players[pair[0]]!);
  if (index === 1) {
    if (!side || (draw !== 'random' && draw !== side)) return [];
    return pool.filter((p) => alignmentOf(p) === side);
  }
  const allowed = new Set([
    ...(draw === 'evil' ? [] : firstTokens(state, 'good')),
    ...(draw === 'good' ? [] : firstTokens(state, 'evil')),
  ]);
  return pool.filter((p) => allowed.has(p));
}

/** Both phone dealing and manual placement need a possible draw. */
export function readyForPairDraw(state: GameState) {
  if (revolutionaryProblem(state, true)) return false;
  return (
    !revolutionaryPair(state) ||
    !!(state.revolutionaryDraw && pairDrawOptions(state)[state.revolutionaryDraw])
  );
}

export function pairDrawProblem(state: GameState) {
  if (fixedAssignments(state)) return revolutionaryProblem(state);
  const problem = revolutionaryProblem(state, true);
  const pair = revolutionaryPair(state);
  if (problem || !pair) return problem;
  if (remaining(state, 0).some((p) => isTraveller(p) && !alignmentOf(p)))
    return 'Choose Traveller teams first so the pair can draw matching tokens.';
  if (!readyForPairDraw(state))
    return 'No matching tokens for this draw. Check Traveller teams or go back and change the pair’s draw.';
  return null;
}

export function partnerTokens(state: GameState) {
  const pair = drawingPair(state);
  if (!pair) return [];
  return pairPool(
    state,
    1,
    eligibleHolders(state, pair[1]).filter((p) => p.id !== pair[0]),
  );
}

export function givePartnerToken(state: GameState, holderId: string): GameEvent[] {
  const pair = revolutionaryPair(state);
  if (!pair || !partnerTokens(state).some((p) => p.id === holderId))
    throw new Error('Choose a remaining token on the same team');
  return pair[1] === holderId
    ? []
    : [{ type: 'CharactersSwapped', playerIds: [pair[1], holderId] }];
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
  const seatPlayer = state.players[handoutOrder(state)[seatIndex] ?? ''];
  if (fixedAssignments(state) || !seatPlayer || wasGiven(state, seatPlayer)) return [];
  const pool = onTheirSide(
    state,
    seatPlayer.id,
    pairPool(
      state,
      seatIndex,
      remaining(state, seatIndex).filter((p) => p.characterId && !wasGiven(state, p)),
    ),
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
  if (fixedAssignments(state)) return [];
  const seatPlayer = state.players[handoutOrder(state)[seatIndex] ?? ''];
  if (!seatPlayer || wasGiven(state, seatPlayer)) return [];
  const pool = remaining(state, seatIndex + 1).filter((p) => {
    const shown = shownCharacter(p);
    return p.characterId && !wasGiven(state, p) && shown !== null && !had.includes(shown);
  });
  return onTheirSide(state, seatPlayer.id, pairPool(state, seatIndex, pool));
}

/** How many re-rolls this player has left, given the characters they've put back so far. */
export function rerollsLeft(
  state: GameState,
  playerId: PlayerId,
  putBack: readonly CharacterId[],
): number {
  if (fixedAssignments(state) || travellerGivenTo(state, playerId)) return 0;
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
  const seatPlayer = state.players[handoutOrder(state)[seatIndex] ?? ''];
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
  if (hiddenIdentities(state)) return null;
  const player = state.players[handoutOrder(state)[seatIndex] ?? ''];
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
  if (hiddenIdentities(state)) return false;
  const pair = drawingPair(state);
  if (assignedByGardener(state) && (seatIndex >= state.seats.length || revolutionaryProblem(state)))
    return false;
  if (pair && seatIndex > 0) {
    if (revolutionaryProblem(state, true)) return false;
    if (seatIndex === 1 && !partnerTokens(state).length) return false;
    if (seatIndex > 1 && revolutionaryProblem(state)) return false;
  }
  return (
    handoutOrder(state)
      .slice(0, seatIndex)
      .every((id) => id !== null && shown[id] !== undefined) &&
    Object.entries(shown).every(([id, { characterId, alignment }]) => {
      const player = state.players[id];
      return (
        player !== undefined &&
        shownCharacter(player) === characterId &&
        (!assignedByGardener(state) || alignment === player.travellerAlignment)
      );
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
