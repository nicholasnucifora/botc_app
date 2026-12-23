import { hinduDemonDeath, hinduHeirs } from '../characters/storyteller/hindu';
import { findCharacter } from '../../data/characters';
import type { GameResult, GameState, PlayerState } from '../model/state';
import type { Alignment, PlayerId } from '../model/types';
import { aliveCount, executionOn, livingCounts } from '../selectors/life';
import { alignmentOf, playerLabel, seatedPlayers } from '../selectors/players';
import { abilityOf, abilityWorks, hasAbility, vortoxWorks } from '../selectors/status';
import { isDemon } from './death';

/**
 * Win checks (TB rules §4.6, S&V §4). The app only ever announces a win: the Storyteller
 * confirms it before the game ends.
 */

/** For the private grimoire only. The public voting total may be different. */
export function travellerEndgame(state: GameState) {
  const counts = livingCounts(state, 'win');
  if (!counts.hasTravellers || state.result) return null;
  return {
    ...counts,
    finalThree:
      counts.nonTravellers === 3 && seatedPlayers(state).some((p) => p.alive && isDemon(p)),
  };
}

/** Shared with game review so the full count also appears in the right Stats category. */
export function twoLeftReason(state: GameState) {
  const { alive, travellers, nonTravellers } = livingCounts(state, 'win');
  if (nonTravellers > 2) return null;
  if (!travellers)
    return alive === 1 ? 'Only 1 player is alive.' : `Only ${alive} players are alive.`;
  if (nonTravellers === 0) return 'Only Travellers are alive.';
  const excluded = travellers === 1 ? '1 is a Traveller' : `${travellers} are Travellers`;
  const remaining =
    nonTravellers === 1 ? '1 non-Traveller remains' : `${nonTravellers} non-Travellers remain`;
  const demon = seatedPlayers(state).filter((p) => p.alive && isDemon(p)).length === 1;
  const who =
    demon && nonTravellers === 1
      ? 'The Demon is the last non-Traveller'
      : `Only ${remaining}${demon ? ', including the Demon' : ''}`;
  return `Of ${alive} living players, ${excluded}. ${who}.`;
}

/** Wins that follow from who's alive: checked after every death. */
export function detectWin(state: GameState): GameResult | null {
  if (state.result) return null;
  const early = hinduDemonDeath(state);
  if (early && !hinduHeirs(state).length)
    return {
      winner: 'good',
      reason: state.hinduSuccession
        ? 'Hindu · The Demon died with no living Minion to take over.'
        : 'Hindu · The Demon was among the first four deaths.',
    };
  const players = seatedPlayers(state);
  const demons = players.filter(isDemon);
  // The Mastermind's extra day: the game goes on until that day's execution (or dusk).
  if (state.mastermind) return null;
  if (!early && !demons.some((p) => p.alive)) {
    // A game with no Demon at all is only possible mid-setup, unless an ability (the Pit-Hag)
    // turned the Demon into something else.
    const demonRemoved = state.characterChanges.some(
      (c) => c.from !== null && findCharacter(c.from)?.team === 'demon',
    );
    if (demons.length === 0 && !demonRemoved) return null;
    const reason =
      demons.length === 0
        ? 'There is no Demon in play.'
        : demons.length > 1
          ? 'Every Demon is dead.'
          : 'The Demon is dead.';
    const good = goodWins(state, reason);
    if (good) return good;
  }
  const reason = twoLeftReason(state);
  return reason ? { winner: 'evil', reason } : null;
}

/** Good wins, unless the Evil Twin stops it (both Twins alive). */
function goodWins(state: GameState, reason: string): GameResult | null {
  return twinsBlockGood(state) ? null : { winner: 'good', reason };
}

/** A team wins (the Saint's or the Klutz's team loses): good wins can be blocked by the Twins. */
function teamWins(state: GameState, winner: Alignment, reason: string): GameResult | null {
  return winner === 'good' ? goodWins(state, reason) : { winner, reason };
}

/** The Evil Twin and the opposing player chosen as their twin. */
export function twins(state: GameState): { evilTwin: PlayerState; twin: PlayerState } | null {
  // The Evil Twin, or an Apprentice with the Evil Twin's ability.
  const evilTwin = seatedPlayers(state).find((p) => abilityOf(state, p) === 'eviltwin');
  const twin = state.goodTwinId ? state.players[state.goodTwinId] : undefined;
  return evilTwin && twin ? { evilTwin, twin } : null;
}

/** "Good can't win if you both live": while the Evil Twin's ability works. */
export function twinsBlockGood(state: GameState): boolean {
  const pair = twins(state);
  return !!pair && pair.evilTwin.alive && pair.twin.alive && abilityWorks(state, pair.evilTwin.id);
}

/**
 * Wins caused by an execution: the Mastermind's extra day ("their team loses"), the Saint
 * ("your team loses", only if they die) and the Evil Twin ("if the good player is executed,
 * evil wins"). Pass the state before the execution, and whether they died.
 */
export function executionWin(
  before: GameState,
  executedId: PlayerId,
  died = true,
): GameResult | null {
  return (
    mastermindExecution(before, executedId) ??
    (died ? saintLoss(before, executedId) : null) ??
    twinExecuted(before, executedId)
  );
}

/** The Mastermind's deciding day: whoever is executed, their team loses. */
function mastermindExecution(before: GameState, executedId: PlayerId): GameResult | null {
  const player = before.players[executedId];
  if (!before.mastermind || !player || before.phase.kind !== 'day') return null;
  if (before.phase.day !== before.mastermind.day + 1) return null;
  const loser = alignmentOf(player) ?? 'good';
  return teamWins(
    before,
    loser === 'good' ? 'evil' : 'good',
    `The Mastermind's extra day: ${playerLabel(before, executedId)} (${loser}) was executed, so their team loses.`,
  );
}

/** "If you die by execution, your team loses." Pass the state before the execution. */
export function saintLoss(before: GameState, executedId: PlayerId): GameResult | null {
  const player = before.players[executedId];
  if (!player?.alive || abilityOf(before, player) !== 'saint' || !abilityWorks(before, player.id)) {
    return null;
  }
  const loser = alignmentOf(player) ?? 'good';
  return teamWins(
    before,
    loser === 'good' ? 'evil' : 'good',
    `The Saint (${playerLabel(before, player.id)}) was executed.`,
  );
}

/** The good-aligned Twin is executed while the Evil Twin's ability works: evil wins. */
function twinExecuted(before: GameState, executedId: PlayerId): GameResult | null {
  const pair = twins(before);
  const executed = before.players[executedId];
  if (!pair || !executed?.alive) return null;
  if (executedId !== pair.evilTwin.id && executedId !== pair.twin.id) return null;
  if (alignmentOf(executed) !== 'good') return null;
  // A Vigormortis Minion can keep the execution trigger even after death.
  if (!hasAbility(before, pair.evilTwin.id) || !abilityWorks(before, pair.evilTwin.id)) return null;
  return {
    winner: 'evil',
    reason: `${playerLabel(before, executedId)}, the good Twin, was executed.`,
  };
}

/**
 * The dead Klutz chose a player: if they're evil, the Klutz's team loses (an evil Klutz
 * choosing an evil player loses for evil). Uses true alignment; a drunk Klutz has no ability.
 */
export function klutzResult(
  state: GameState,
  klutzId: PlayerId,
  chosenId: PlayerId,
): GameResult | null {
  const klutz = state.players[klutzId];
  const chosen = state.players[chosenId];
  if (!klutz || !chosen || abilityOf(state, klutz) !== 'klutz' || !abilityWorks(state, klutz.id)) {
    return null;
  }
  if (alignmentOf(chosen) !== 'evil') return null;
  const loser = alignmentOf(klutz) ?? 'good';
  return teamWins(
    state,
    loser === 'good' ? 'evil' : 'good',
    `The Klutz (${playerLabel(state, klutz.id)}) chose ${playerLabel(state, chosen.id)}, who is evil.`,
  );
}

/** Wins checked at dusk: the Mastermind's extra day, the Vortox (no execution), the Mayor. */
export function duskWin(state: GameState, day: number): GameResult | null {
  if (state.mastermind && day === state.mastermind.day + 1 && !executionOn(state, day)) {
    return goodWins(state, "Nobody was executed on the Mastermind's extra day.");
  }
  return vortoxWin(state, day) ?? mayorWin(state, day);
}

/** "Each day, if no-one is executed, evil wins." Exiles don't count. */
export function vortoxWin(state: GameState, day: number): GameResult | null {
  if (state.result || executionOn(state, day) || !vortoxWorks(state)) return null;
  return { winner: 'evil', reason: 'Nobody was executed today, and the Vortox is in play.' };
}

/**
 * At dusk: good wins if exactly 3 players are alive (Travellers count), nobody was executed
 * today, and the Mayor is alive, sober and healthy.
 */
export function mayorWin(state: GameState, day: number): GameResult | null {
  if (state.result || executionOn(state, day)) return null;
  if (aliveCount(state, { travellers: true }) !== 3) return null;
  const mayor = seatedPlayers(state).find(
    (p) => p.alive && abilityOf(state, p) === 'mayor' && abilityWorks(state, p.id),
  );
  if (!mayor) return null;
  return goodWins(
    state,
    `Only 3 players are alive, nobody was executed today, and ${playerLabel(state, mayor.id)} is the Mayor.`,
  );
}
