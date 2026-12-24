import { changeInstructions } from '../selectors/storyteller';
import { hinduNumber } from '../characters/storyteller/hindu';
import { getCharacter } from '../../data/characters';
import type { GameEvent } from '../model/events';
import type { GameState, PlayerState } from '../model/state';
import type { PlayerId } from '../model/types';
import { livingCounts } from '../selectors/life';
import {
  actsAs,
  characterOf,
  characterSummary,
  isThe,
  playerLabel,
  seatedPlayers,
} from '../selectors/players';
import { abilityOf, abilityWorks, registersAlive } from '../selectors/status';
import type { Answers, Decision, Line } from './decisions';

/** The Scarlet Woman needs this many living players (not Travellers) when the Demon dies. */
export const SCARLET_WOMAN_MIN_ALIVE = 5;

export function isDemon(player: PlayerState): boolean {
  return characterOf(player)?.team === 'demon';
}

/**
 * Who takes over if this Demon dies now: the Scarlet Woman, if she's alive, sober and healthy
 * and 5+ non-Travellers are alive just before the death (rules §4.5). Pass the state before
 * the death.
 */
export function scarletWomanHeir(before: GameState, demonId: PlayerId): PlayerState | null {
  // A Zombuul still registering dead cannot register another death.
  const demon = before.players[demonId];
  if (!demon || !registersAlive(before, demon)) return null;
  if (livingCounts(before, 'ability').nonTravellers < SCARLET_WOMAN_MIN_ALIVE) return null;
  return (
    seatedPlayers(before).find(
      (p) =>
        p.id !== demonId &&
        p.alive &&
        abilityOf(before, p) === 'scarletwoman' &&
        abilityWorks(before, p.id),
    ) ?? null
  );
}

/** What else happens when a player dies, beyond the death itself. */
export interface Aftermath {
  events: GameEvent[];
  lines: Line[];
  /** Storyteller's-choice questions it raises (★ the Sweetheart's drunk player). */
  decisions: Decision[];
}

/**
 * The consequences of a death (pass the state before it): if the Demon dies, the Scarlet Woman
 * may become the Demon; if the Sweetheart dies, someone is drunk (★); the Barber's haircuts and
 * the Klutz's choice are flagged. Whether the game ends is worked out afterwards (wins.ts).
 */
export function deathAftermath(
  before: GameState,
  dyingId: PlayerId,
  answers: Answers = {},
  newId: () => string = () => `${dyingId}-aftermath`,
  leaving = false,
): Aftermath {
  const dying = before.players[dyingId];
  const none: Aftermath = { events: [], lines: [], decisions: [] };
  if (!dying?.alive) return none;
  if (!leaving && hinduNumber(before)) {
    none.lines.push({
      tone: 'info',
      text: isDemon(dying)
        ? before.hinduSuccession
          ? 'Hindu · A living Minion must take over for play to continue.'
          : 'Hindu · An early Demon death gives good the win.'
        : 'Hindu · If play continues, choose a Traveller immediately. Their team stays secret.',
    });
    return none;
  }
  const label = (id: PlayerId) => playerLabel(before, id);
  const result = isDemon(dying) ? demonDeath(before, dying) : none;
  const works = abilityWorks(before, dying.id);

  const ability = abilityOf(before, dying);
  if (ability === 'sweetheart' && works) {
    const decision: Decision = {
      id: 'sweetheart',
      pick: 'player',
      question: `${dying.name} ${isThe(dying, 'sweetheart')}: who is drunk from now on? (Any player: usually a Townsfolk.)`,
      options: seatedPlayers(before)
        .filter((p) => p.id !== dying.id)
        .map((p) => ({ value: p.id, label: `${p.name} (${characterSummary(p)})` })),
    };
    result.decisions.push(decision);
    const drunk = answers.sweetheart;
    if (drunk && decision.options.some((o) => o.value === drunk)) {
      result.events.push({
        type: 'ReminderAdded',
        reminderId: newId(),
        playerId: drunk,
        label: 'Drunk',
        sourceCharacterId: 'sweetheart',
        // No source player: it lasts for the rest of the game.
        sourcePlayerId: null,
        expires: 'never',
      });
      result.lines.push({
        tone: 'warning',
        text: `${label(drunk)} is drunk from now on (the Sweetheart).`,
      });
    }
  }
  if (ability === 'barber' && works) {
    result.lines.push({
      tone: 'info',
      text: 'The Barber died: tonight the Demon may choose 2 players to swap characters.',
    });
  }
  if (actsAs(dying) === 'klutz') {
    result.lines.push({
      tone: 'info',
      text: `${dying.name} ${ability === 'klutz' ? isThe(dying, 'klutz') : "thinks they're the Klutz"}: when they learn they died, they must publicly choose an alive player. Record it on the Day screen.`,
    });
  }
  return result;
}

/** Check succession on a registered death, including a Zombuul's apparent death.
 * Only a real death goes through the other aftermath (Hindu, etc.). */
export function demonDeath(before: GameState, dying: PlayerState, seeming = false): Aftermath {
  const result: Aftermath = { events: [], lines: [], decisions: [] };
  // The Fang Gu jump has already created its replacement. Its jinx prevents
  // a second Fang Gu. Other Demons dying still trigger the Scarlet Woman.
  if (
    dying.characterId === 'fanggu' &&
    seatedPlayers(before).some((p) => p.id !== dying.id && p.alive && p.characterId === 'fanggu')
  )
    return result;

  const label = (id: PlayerId) => playerLabel(before, id);
  const heir = scarletWomanHeir(before, dying.id);
  const alive = livingCounts(before, 'ability').nonTravellers;
  if (heir) {
    const demonName = getCharacter(dying.characterId!).name;
    const tell = seeming ? `Tell ${label(heir.id)} privately tonight.` : "They're told tonight.";
    result.events.push({
      type: 'CharacterChanged',
      playerId: heir.id,
      characterId: dying.characterId!,
      cause: 'scarletwoman',
    });
    result.lines.push({
      tone: 'warning',
      text: `${label(heir.id)}, ${heir.gainedAbility === 'scarletwoman' ? "with the Scarlet Woman's ability" : 'the Scarlet Woman'}, becomes the ${demonName} (${alive} players were alive, not counting Travellers). ${seeming ? 'Both Zombuuls are alive.' : 'The game goes on.'} ${changeInstructions(before, tell)}`,
    });
    return result;
  }

  const scarletWoman = seatedPlayers(before).find(
    (p) => p.alive && abilityOf(before, p) === 'scarletwoman',
  );
  if (scarletWoman) {
    result.lines.push({
      tone: 'info',
      text: !registersAlive(before, dying)
        ? `${label(dying.id)} already registered as dead. The Scarlet Woman (${label(scarletWoman.id)}) gets no second chance.`
        : alive < SCARLET_WOMAN_MIN_ALIVE
          ? `Only ${alive} players were alive (not counting Travellers), so the Scarlet Woman (${label(scarletWoman.id)}) can't take over.`
          : `The Scarlet Woman (${label(scarletWoman.id)}) is drunk or poisoned, so she can't take over.`,
    });
  }
  return result;
}
