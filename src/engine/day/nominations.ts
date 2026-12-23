import type { GameEvent } from '../model/events';
import { gameScript } from '../setup/bootlegger';
import type { GameState, Nomination, PlayerState } from '../model/state';
import type { CharacterId, PlayerId } from '../model/types';
import { executionOn, livingCounts } from '../selectors/life';
import {
  alignmentOf,
  appearsAlive,
  characterOf,
  isTraveller,
  seatedPlayers,
} from '../selectors/players';
import { hasAbility, abilityUsed, abilityWorks, remindersOn } from '../selectors/status';

/**
 * Nominations and votes, recorded as they happen. They're public: everyone at the table sees
 * them, so they can be recorded with the grimoire hidden. What they mean for the night (a Demon
 * voted, a Minion nominated) is worked out when they're recorded, because it's about who the
 * Demon and Minions were at the time. See docs/RULES_SECTS_AND_VIOLETS.md §3.
 */

export function nominationsOn(state: GameState, day: number): Nomination[] {
  return state.nominations.filter((n) => n.day === day);
}

/** A Bishop stands for the Storyteller only before the Butcher's extra round. */
export function fixedNominator(state: GameState, nomineeId: PlayerId | undefined) {
  if (state.phase.kind !== 'day') return;
  const current = currentNomination(state);
  if (current && current.nomineeId === nomineeId)
    return { player: state.players[current.nominatorId]!, byStoryteller: !!current.byStoryteller };

  if (executionOn(state, state.phase.day)) {
    const turn = butcherTurn(state);
    if (turn) return { player: turn.player, byStoryteller: false };
    return;
  }
  const bishop = working(state, 'bishop');
  if (bishop) return { player: bishop, byStoryteller: true };
}

/**
 * Nominations and votes are recorded on scripts where it matters who nominated and voted (the
 * Flowergirl, the Town Crier). It goes by the script, not who's in play, so it gives nothing away.
 */
export function tracksNominations(state: GameState): boolean {
  const ids = gameScript(state).characterIds;
  return ids.includes('flowergirl') || ids.includes('towncrier');
}

/**
 * Today's first vote, while it's still the latest: the Gunslinger's moment. `undefined` where
 * nominations aren't recorded (the Storyteller keeps track), and `null` when it isn't now: nobody
 * has voted on the first nomination yet, or the next nomination has started.
 */
export function firstVote(state: GameState, day: number): Nomination | null | undefined {
  if (!tracksNominations(state)) return undefined;
  const today = nominationsOn(state, day);
  const first = today.length === 1 ? today[0] : undefined;
  return first && first.voterIds.length > 0 ? first : null;
}

/**
 * The Gunslinger can shoot now: straight after the day's first vote is tallied, once (twice with
 * the Barista). Whether they do or not, that's it for the day: it's gone once the next nomination
 * starts, or someone is executed. Calling for an exile isn't a nomination, so it doesn't count.
 * See docs/RULES_TROUBLE_BREWING.md (Travellers).
 */
export function gunslingerCanShoot(state: GameState, gunslingerId: PlayerId): boolean {
  if (state.phase.kind !== 'day' || abilityUsed(state, gunslingerId, 'gunslinger')) return false;
  if (executionOn(state, state.phase.day) !== undefined) return false;
  return firstVote(state, state.phase.day) !== null;
}

/** A living player with this character whose ability works (the Bishop, the Voudon). */
function working(state: GameState, characterId: CharacterId): PlayerState | undefined {
  return seatedPlayers(state).find(
    (p) => p.characterId === characterId && hasAbility(state, p.id) && abilityWorks(state, p.id),
  );
}

export function bishopMark(playerId: string, target: string, reminderId: string): GameEvent {
  return {
    type: 'ReminderAdded',
    reminderId,
    playerId,
    label: 'Nominated ' + target,
    sourceCharacterId: 'bishop',
    sourcePlayerId: playerId,
    expires: 'dusk',
  };
}

export function bishopDone(state: GameState, player: PlayerState, target: string) {
  if (state.phase.kind !== 'day') return false;
  return tracksNominations(state)
    ? nominationsOn(state, state.phase.day).some(
        (n) => n.byStoryteller && n.nominatorId === player.id && n.nomineeAlignment === target,
      )
    : remindersOn(state, player.id).some(
        (r) => r.sourceCharacterId === 'bishop' && r.label === `Nominated ${target}`,
      );
}

/** Don't trap a Storyteller when there is no eligible opposing player left. */
export function bishopOwed(state: GameState) {
  const player = working(state, 'bishop');
  if (!player || state.phase.kind !== 'day' || !state.nominationsOpen) return;
  const day = state.phase.day;
  const side = alignmentOf(player);
  if (!side || executionOn(state, day)) return;
  const target = side === 'good' ? 'evil' : 'good';
  if (
    !bishopDone(state, player, target) &&
    seatedPlayers(state).some((p) => alignmentOf(p) === target && canBeNominated(state, p.id, day))
  )
    return target;
}

/** With a Bishop the recorded player stands for the Storyteller, who cannot be killed. */
export function storytellerNominates(state: GameState): boolean {
  return !!working(state, 'bishop');
}

/** The Voudon is alive with their ability working: only they and the dead vote. */
export function workingVoudon(state: GameState): PlayerState | undefined {
  return working(state, 'voudon');
}

/** After one execution the Butcher may nominate once, then that vote can cause one execution. */
export function butcherTurn(state: GameState) {
  if (state.phase.kind !== 'day' || state.result) return;
  const day = state.phase.day;
  if (state.executions.filter((e) => e.day === day).length !== 1) return;
  if (state.pardons.some((p) => p.day === day && p.afterExecution)) return;
  const player = working(state, 'butcher');
  if (!player) return;
  const nomination = nominationsOn(state, day).find(
    (n) => n.afterExecution && n.nominatorId === player.id,
  );
  return { player, nomination };
}

/** The latest vote in this round. A Butcher's vote starts a new round after the first execution. */
export function currentNomination(state: GameState) {
  if (state.phase.kind !== 'day') return;
  const day = state.phase.day;
  const latest = nominationsOn(state, day).at(-1);
  return latest?.afterExecution === !!executionOn(state, day) ? latest : undefined;
}

/** A pardon changes the tally for execution, not whose hands went up. */
export function pardoned(
  state: GameState,
  nomineeId: PlayerId,
  day: number,
  afterExecution: boolean,
) {
  return state.pardons.some(
    (p) => p.day === day && p.nomineeId === nomineeId && p.afterExecution === afterExecution,
  );
}

/**
 * Living players nominate, once a day. The Butcher may nominate again after the day's first
 * execution. With the Bishop, only the Storyteller nominates: as often as they like, recorded as
 * the Bishop's nominations.
 */
export function canNominate(state: GameState, playerId: PlayerId, day: number): boolean {
  const player = state.players[playerId];
  if (!player) return false;
  if (hasLeft(state, playerId)) return false;
  if (executionOn(state, day)) {
    const turn = butcherTurn(state);
    return turn?.player.id === playerId && !turn.nomination;
  }
  const bishop = working(state, 'bishop');
  if (bishop) return playerId === bishop.id;
  return appearsAlive(player) && !nominationsOn(state, day).some((n) => n.nominatorId === playerId);
}

/** Anyone can be nominated once a day, dead or alive. Travellers are exiled instead. */
export function canBeNominated(state: GameState, playerId: PlayerId, day: number): boolean {
  const player = state.players[playerId];
  if (!player || isTraveller(player) || hasLeft(state, playerId)) return false;
  if (executionOn(state, day)) {
    const turn = butcherTurn(state);
    return !!turn && !turn.nomination;
  }
  return !nominationsOn(state, day).some((n) => n.nomineeId === playerId);
}

export function hasLeft(state: GameState, id: PlayerId) {
  return (
    !state.seating.includes(id) || state.deaths.some((d) => d.playerId === id && d.cause === 'left')
  );
}

export function exileThreshold(state: GameState) {
  return Math.ceil(state.seating.filter((id) => !hasLeft(state, id)).length / 2);
}

export function canDonate(state: GameState, beggarId: PlayerId, playerId: PlayerId) {
  const donor = state.players[playerId];
  return (
    !!donor &&
    beggarId !== playerId &&
    !appearsAlive(donor) &&
    !hasLeft(state, playerId) &&
    !ghostVoteUsed(state, playerId)
  );
}

export function beggarTokens(state: GameState, id: PlayerId) {
  return state.donatedTokens.filter((t) => t.beggarId === id && !t.spentOn).length;
}

/** Keep the source so correcting a manual mark never undoes a donation or a counted hand. */
function spentToken(state: GameState, playerId: PlayerId, since = 0) {
  // Keep the original ballots and Beggar's gifts intact. After the Ferryman returns a
  // token, only uses from the declared final day onward spend the new one.
  if (state.ferryman?.returned?.includes(playerId)) since = Math.max(since, state.ferryman.day);
  if (state.donatedTokens.some((t) => t.day >= since && t.donorId === playerId)) return 'given';
  if (state.nominations.some((n) => n.day >= since && n.ghostVoterIds.includes(playerId)))
    return 'counted';
  if (state.manualDeadVotes.some((m) => m.day >= since && m.playerId === playerId)) return 'manual';
  return null;
}

export function ghostVoteUsed(state: GameState, playerId: PlayerId): boolean {
  return spentToken(state, playerId) !== null;
}

/** The public token stays as it was even when voting is free under the Voudon. */
export function deadVoteToken(state: GameState, playerId: PlayerId) {
  const player = state.players[playerId];
  if (!player || appearsAlive(player) || hasLeft(state, playerId)) return null;
  return spentToken(state, playerId) ?? 'available';
}

export function deadVoteChange(state: GameState, playerId: PlayerId) {
  if (state.phase.kind !== 'day' || state.result || workingVoudon(state)) return null;
  const token = deadVoteToken(state, playerId);
  if (token !== 'available' && token !== 'manual') return null;
  return { type: 'DeadVoteSet', playerId, spent: token === 'available' } as const;
}

/** The Storyteller judges the final day. Falling to three is a cue, never an automatic grant. */
export function ferrymanOffer(state: GameState) {
  return state.storytellerCharacters.includes('ferryman') ? ferrymanDay(state) : null;
}

/** Also used to preview the next step before announcing the Ferryman. */
export function ferrymanDay(state: GameState) {
  if (state.phase.kind === 'setup' || state.result) return null;
  const day = state.phase.kind === 'night' ? state.phase.night : state.phase.day;
  if (state.ferryman?.returned)
    return state.ferryman.day === day
      ? { day, returned: true, ids: state.ferryman.returned, prompt: false }
      : null;
  const here = seatedPlayers(state).filter((p) => !hasLeft(state, p.id));
  const dead = here.filter((p) => !appearsAlive(p));
  if (!dead.length) return null;
  const ids = dead
    .filter((p) => ghostVoteUsed(state, p.id) && !spentToken(state, p.id, day))
    .map((p) => p.id);
  const likely =
    here.filter((p) => appearsAlive(p) && !isTraveller(p)).length <= 3 ||
    state.mastermind?.day === day - 1;
  return { day, returned: false, ids, prompt: likely && state.ferryman?.day !== day };
}

/** A late arrival can join the circle without changing a count in progress. */
export function votingRound(state: GameState): NonNullable<Nomination['round']> {
  const { alive, travellers } = livingCounts(state, 'vote');
  return {
    alive,
    travellers,
    voudonId: workingVoudon(state)?.id ?? null,
    weighted: votesWeighted(state),
    voters: seatedPlayers(state)
      .filter((p) => !hasLeft(state, p.id))
      .map((p) => {
        const team = characterOf(p)?.team;
        return {
          id: p.id,
          alive: appearsAlive(p),
          beggar: p.characterId === 'beggar',
          demon: team === 'demon',
          outsider: team === 'outsider',
          evil: alignmentOf(p) === 'evil',
        };
      }),
  };
}

/**
 * The living can always vote. A dead player can if they still have their ghost vote, or to take
 * back the one they just gave on this nomination. With the Voudon, only the Voudon and the dead
 * vote, and the dead don't need their ghost vote.
 */
export function canVote(
  state: GameState,
  nomination: Nomination | null,
  playerId: PlayerId,
): boolean {
  const player = state.players[playerId];
  if (!player || hasLeft(state, playerId)) return false;
  if (nomination?.voterIds.includes(playerId)) return true;
  const round = nomination?.round;
  const atStart = round?.voters.find((v) => v.id === playerId);
  if (round && !atStart) return false;
  const alive = atStart?.alive ?? appearsAlive(player);
  const voudonId = round ? round.voudonId : workingVoudon(state)?.id;
  if (voudonId) return playerId === voudonId || !alive;
  if (alive)
    return (
      !(atStart?.beggar ?? player.characterId === 'beggar') || beggarTokens(state, playerId) > 0
    );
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
  if (pardoned(state, nomination.nomineeId, nomination.day, nomination.afterExecution)) return 0;
  return nomination.voterIds.reduce((sum, id) => sum + (nomination.weights[id] ?? 1), 0);
}

/**
 * Someone's vote might not count as 1 (a Bureaucrat or Thief is in play): to the table, count
 * hands while they go up, and the votes only once they're all in.
 */
export function votesWeighted(state: GameState, nomination?: Nomination): boolean {
  if (
    nomination?.round?.weighted ||
    (nomination && Object.values(nomination.weights).some((w) => w !== 1))
  )
    return true;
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
  let block: Block | null = null;
  const afterExecution = !!executionOn(state, day);
  for (const n of nominationsOn(state, day)) {
    if (n.afterExecution !== afterExecution) continue;
    const votes = voteCount(state, n);
    // Exiling the Voudon changes later votes, never a vote already counted.
    if (votes < n.votesNeeded) continue;
    if (!block || votes > block.votes) block = { nomineeId: n.nomineeId, votes };
    else if (votes === block.votes) block = { nomineeId: null, votes };
  }
  return block;
}
