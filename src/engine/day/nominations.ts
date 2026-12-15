import type { GameState, Nomination, PlayerState } from '../model/state';
import type { CharacterId, PlayerId } from '../model/types';
import { executionOn } from '../selectors/life';
import { appearsAlive, isTraveller, seatedPlayers } from '../selectors/players';
import { abilityWorks, remindersOn } from '../selectors/status';

/**
 * Nominations and votes, recorded as they happen. They're public: everyone at the table sees
 * them, so they can be recorded with the grimoire hidden. What they mean for the night (a Demon
 * voted, a Minion nominated) is worked out when they're recorded, because it's about who the
 * Demon and Minions were at the time. See docs/RULES_SECTS_AND_VIOLETS.md §3.
 */

export function nominationsOn(state: GameState, day: number): Nomination[] {
  return state.nominations.filter((n) => n.day === day);
}

/** A living player with this character whose ability works (the Bishop, the Voudon). */
function working(state: GameState, characterId: CharacterId): PlayerState | undefined {
  return seatedPlayers(state).find(
    (p) => p.alive && p.characterId === characterId && abilityWorks(state, p.id),
  );
}

/** The Voudon is alive with their ability working: only they and the dead vote. */
export function workingVoudon(state: GameState): PlayerState | undefined {
  return working(state, 'voudon');
}

/**
 * Living players nominate, once a day. The Butcher may nominate again after the day's first
 * execution. With the Bishop, only the Storyteller nominates: as often as they like, recorded as
 * the Bishop's nominations.
 */
export function canNominate(state: GameState, playerId: PlayerId, day: number): boolean {
  const player = state.players[playerId];
  if (!player || !appearsAlive(player)) return false;
  const bishop = working(state, 'bishop');
  if (bishop) return playerId === bishop.id;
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
 * back the one they just gave on this nomination. With the Voudon, only the Voudon and the dead
 * vote, and the dead don't need their ghost vote.
 */
export function canVote(state: GameState, nomination: Nomination, playerId: PlayerId): boolean {
  const player = state.players[playerId];
  if (!player) return false;
  if (nomination.voterIds.includes(playerId)) return true;
  const voudon = workingVoudon(state);
  if (voudon) return playerId === voudon.id || !appearsAlive(player);
  if (appearsAlive(player)) return true;
  return !ghostVoteUsed(state, playerId);
}

/**
 * What a player's vote counts as: 3 for the Bureaucrat's chosen player, negative for the
 * Thief's, and -3 if both chose them (while the Traveller's ability works).
 */
export function voteWeight(state: GameState, playerId: PlayerId): number {
  const on = remindersOn(state, playerId);
  const times = on.some((r) => r.sourceCharacterId === 'bureaucrat' && r.label === '3 Votes')
    ? 3
    : 1;
  return on.some((r) => r.sourceCharacterId === 'thief' && r.label === 'Negative Vote')
    ? -times
    : times;
}

/** A nomination's votes, counting the Bureaucrat's and the Thief's players as theirs count. */
export function voteCount(state: GameState, nomination: Nomination): number {
  return nomination.voterIds.reduce((sum, id) => sum + voteWeight(state, id), 0);
}

/**
 * Someone's vote might not count as 1 (a Bureaucrat or Thief is in play): to the table, count
 * hands while they go up, and the votes only once they're all in.
 */
export function votesWeighted(state: GameState): boolean {
  return seatedPlayers(state).some(
    (p) => p.alive && (p.characterId === 'bureaucrat' || p.characterId === 'thief'),
  );
}

/** Who's about to be executed. `nomineeId` is null when the top votes are tied. */
export interface Block {
  nomineeId: PlayerId | null;
  votes: number;
}

/**
 * Who's on the block from the votes recorded: the most votes, if that's at least the votes they
 * needed, and on their own (a tie means nobody). Null when nobody has reached it. With the
 * Voudon, no majority is needed.
 */
export function theBlock(state: GameState, day: number): Block | null {
  const needed = (n: Nomination) => (workingVoudon(state) ? 1 : n.votesNeeded);
  let block: Block | null = null;
  for (const n of nominationsOn(state, day)) {
    const votes = voteCount(state, n);
    if (votes < needed(n)) continue;
    if (!block || votes > block.votes) block = { nomineeId: n.nomineeId, votes };
    else if (votes === block.votes) block = { nomineeId: null, votes };
  }
  return block;
}
