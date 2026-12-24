import type { GameEvent } from '../model/events';
import type { GameResult, GameState, PlayerState } from '../model/state';
import { applyEvent } from '../reducer';
import { SCARLET_WOMAN_MIN_ALIVE, isDemon } from '../resolution/death';
import { executePlayer, killPlayer, type KillCause } from '../resolution/kill';
import { hinduNumber } from '../characters/storyteller/hindu';
import { blockingTwins } from '../selectors/twins';
import { detectWin, executionWin } from '../resolution/wins';
import { livingCounts } from '../selectors/life';
import { seatedPlayers } from '../selectors/players';
import { abilityOf, abilityWorks, hasAbility, registersAlive } from '../selectors/status';
import { continues, ends, listOf, role, who, wins, type NotePart } from './note';

/** How a player would die today: executed, or killed some other way (the Slayer's shot…). */
export type DeathBy = KillCause | 'execution';

/** What a death today would lead to, played through the rules without recording anything. */
export interface Aftermath {
  /** It asks you something first (★), so what happens is your call. */
  yourCall: boolean;
  died: boolean;
  /** The Zombuul's first death: they live, but seem dead. */
  seemed: boolean;
  /** The game would end. */
  win: GameResult | null;
  events: readonly GameEvent[];
  after: GameState;
}

/** Plays a death through (the same rules as recording it), to say what it would do. */
export function aftermathOf(state: GameState, player: PlayerState, how: DeathBy): Aftermath {
  const noIds = () => 'preview';
  const executed = how === 'execution';
  const result = executed
    ? executePlayer(state, player.id, {}, noIds)
    : killPlayer(state, player.id, how, {}, noIds);
  const after = result.events.reduce<GameState>(applyEvent, state);
  const yourCall = result.decisions.length > 0;
  return {
    yourCall,
    died: result.died,
    seemed: result.events.some((e) => e.type === 'PlayerSeemedToDie'),
    win: yourCall
      ? null
      : ((executed ? executionWin(state, player.id, result.died) : null) ?? detectWin(after)),
    events: result.events,
    after,
  };
}

/**
 * What happens if this player is executed or killed today, spelled out with the outcome picked
 * out: "the game continues and [Ed] becomes the [Imp]", "the game ends and good wins". Every
 * script's twists are in, because it's the rules played through: the Scarlet Woman, another
 * Demon, the Evil Twin, the Saint, the Zombuul, the Mastermind, protection.
 */
export function whatHappens(state: GameState, player: PlayerState, how: DeathBy): NotePart[] {
  const result = aftermathOf(state, player, how);
  if (result.yourCall) return ['what happens is your call'];
  if (result.win)
    return [
      ends(wins(result.win.winner)),
      ...(hinduNumber(state) ? [] : noHeir(state, player, result.win)),
    ];
  const goesOn = continues('the game continues');
  const heir = changedTo(result.events, player);
  if (result.seemed) {
    if (heir)
      return [
        continues('the game continues with two living Demons'),
        '. ',
        who(player),
        ' appears dead and ',
        who(heir.id),
        ' becomes a second Zombuul',
      ];
    return [goesOn, ': they live but seem dead (the ', role('zombuul'), '’s first death)'];
  }
  if (!result.died) return [goesOn, ': they don’t die'];
  if (hinduNumber(state))
    return [
      goesOn,
      isDemon(player)
        ? ' and a Minion takes over. Choose a Traveller for the old Demon.'
        : ' and they return as a Traveller.',
    ];
  if (!isDemon(player)) return [goesOn];

  if (heir) {
    return [continues('the game continues and ', who(heir.id), ' becomes the ', role(heir.to))];
  }
  if (result.events.some((e) => e.type === 'MastermindTriggered')) {
    const mastermind = seatedPlayers(state).find(
      (p) =>
        abilityOf(state, p) === 'mastermind' &&
        hasAbility(state, p.id) &&
        abilityWorks(state, p.id),
    );
    return [
      continues('the game continues for 1 more day'),
      ...(mastermind ? [' (', who(mastermind), ')'] : []),
    ];
  }
  const { after } = result;
  const others = seatedPlayers(after).filter((p) => p.alive && p.id !== player.id && isDemon(p));
  if (others.length > 0) {
    return [
      goesOn,
      ': ',
      ...listOf(others),
      others.length > 1 ? ' are Demons too' : ' is a Demon too',
    ];
  }
  const pairs = blockingTwins(after);
  if (pairs.length > 1)
    return [goesOn, ` because ${pairs.length} pairs of Twins still block a good win`];
  const pair = pairs[0];
  if (pair) {
    return [
      goesOn,
      ': good can’t win while ',
      who(pair.evilTwin),
      ' and ',
      who(pair.twin),
      ' both live',
    ];
  }
  return [goesOn];
}

/** Why the Scarlet Woman doesn't take over when the Demon dies, if she's there. */
function noHeir(state: GameState, player: PlayerState, win: GameResult): NotePart[] {
  const scarletWoman = seatedPlayers(state).find(
    (p) => p.alive && abilityOf(state, p) === 'scarletwoman',
  );
  if (!isDemon(player) || win.winner !== 'good' || !scarletWoman) return [];
  if (!registersAlive(state, player))
    return [
      ': ',
      who(player),
      ' already registered as dead, so ',
      who(scarletWoman),
      ' can’t take over',
    ];
  const alive = livingCounts(state, 'ability').nonTravellers;
  return alive < SCARLET_WOMAN_MIN_ALIVE
    ? [`: only ${alive} alive, so `, who(scarletWoman), ' can’t take over']
    : [': ', who(scarletWoman), ' is drunk or poisoned, so can’t take over'];
}

/** Someone who becomes the Demon when this one dies (the Scarlet Woman), and as what. */
function changedTo(
  events: readonly GameEvent[],
  demon: PlayerState,
): { id: string; to: string } | null {
  const change = events.find(
    (e): e is Extract<GameEvent, { type: 'CharacterChanged' }> =>
      e.type === 'CharacterChanged' && e.playerId !== demon.id,
  );
  return change ? { id: change.playerId, to: change.characterId } : null;
}
