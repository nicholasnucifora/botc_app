import type { GameState, Nomination } from '../model/state';
import type { PlayerId } from '../model/types';
import { executionOn } from '../selectors/life';
import { appearsAlive, isTraveller } from '../selectors/players';

/**
 * Nominations and votes, recorded as they happen. They're public: everyone at the table sees
 * them, so they can be recorded with the grimoire hidden. What they mean for the night (a Demon
 * voted, a Minion nominated) is worked out when they're recorded, because it's about who the
 * Demon and Minions were at the time. See docs/RULES_SECTS_AND_VIOLETS.md §3.
 */

export function nominationsOn(state: GameState, day: number): Nomination[] {
  return state.nominations.filter((n) => n.day === day);
}

/**
 * Living players nominate, once a day. The Butcher may nominate again after the day's first
 * execution.
 */
export function canNominate(state: GameState, playerId: PlayerId, day: number): boolean {
  const player = state.players[playerId];
  if (!player || !appearsAlive(player)) return false;
  const made = nominationsOn(state, day).filter((n) => n.nominatorId === playerId).length;
  if (made === 0) return true;
  return made === 1 && player.characterId === 'butcher' && executionOn(state, day) !== undefined;
}

/** Anyone can be nominated once a day, dead or alive. Travellers are exiled instead. */
export function canBeNominated(state: GameState, playerId: PlayerId, day: number): boolean {
  const player = state.players[playerId];
  if (!player || isTraveller(player)) return false;
  return !nominationsOn(state, day).some((n) => n.nomineeId === playerId);
}

/** A dead player votes once more in the whole game. */
export function ghostVoteUsed(state: GameState, playerId: PlayerId): boolean {
  return state.nominations.some((n) => n.ghostVoterIds.includes(playerId));
}

/**
 * The living can always vote. A dead player can if they still have their ghost vote, or to take
 * back the one they just gave on this nomination.
 */
export function canVote(state: GameState, nomination: Nomination, playerId: PlayerId): boolean {
  const player = state.players[playerId];
  if (!player) return false;
  if (appearsAlive(player) || nomination.voterIds.includes(playerId)) return true;
  return !ghostVoteUsed(state, playerId);
}

/** Who's about to be executed. `nomineeId` is null when the top votes are tied. */
export interface Block {
  nomineeId: PlayerId | null;
  votes: number;
}

/**
 * Who's on the block from the votes recorded: the most votes, if that's at least the votes they
 * needed, and on their own (a tie means nobody). Null when nobody has reached it.
 */
export function theBlock(state: GameState, day: number): Block | null {
  let block: Block | null = null;
  for (const n of nominationsOn(state, day)) {
    const votes = n.voterIds.length;
    if (votes < n.votesNeeded) continue;
    if (!block || votes > block.votes) block = { nomineeId: n.nomineeId, votes };
    else if (votes === block.votes) block = { nomineeId: null, votes };
  }
  return block;
}
