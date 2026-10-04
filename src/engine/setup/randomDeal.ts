import { getCharacter } from '../../data/characters';
import type { Script } from '../../data/scripts';
import type { GameEvent } from '../model/events';
import type { CharacterId, PlayerId } from '../model/types';
import { baseTeamCounts, expectedTeamCounts, MAX_PLAYERS, MIN_PLAYERS } from './counts';

export interface DealtCharacter {
  characterId: CharacterId;
  /** For the Drunk: the Townsfolk they believe they are (not otherwise in play). */
  believedCharacterId?: CharacterId;
}

/**
 * A random, legal set of characters for the player count, in random order: one Demon, the
 * right number of Minions, then Outsiders and Townsfolk with setup abilities applied (e.g. the
 * Baron's +2 Outsiders), and a believed Townsfolk for the Drunk.
 *
 * It's a starting point the Storyteller rearranges to match the tokens actually drawn, so it
 * only has to be legal, not match anything. Returns null outside 5–15 players.
 */
export function randomDeal(
  script: Script,
  playerCount: number,
  random: () => number = Math.random,
): DealtCharacter[] | null {
  if (playerCount < MIN_PLAYERS || playerCount > MAX_PLAYERS) return null;
  const pool = (team: string) =>
    shuffle(
      script.characterIds.filter((id) => getCharacter(id).team === team),
      random,
    );

  const base = baseTeamCounts(playerCount);
  const demons = pool('demon').slice(0, base.demon);
  const minions = pool('minion').slice(0, base.minion);
  const counts = expectedTeamCounts(playerCount, [...demons, ...minions]);
  const outsiders = pool('outsider').slice(0, counts.outsider);
  const townsfolkPool = pool('townsfolk');
  const townsfolk = townsfolkPool.slice(0, counts.townsfolk);

  const chosen = [...demons, ...minions, ...outsiders, ...townsfolk];
  if (chosen.length !== playerCount) return null; // the script can't fill these counts

  const unused = townsfolkPool.slice(counts.townsfolk);
  return shuffle(chosen, random).map((characterId) =>
    characterId === 'drunk' && unused[0]
      ? { characterId, believedCharacterId: unused[0] }
      : { characterId },
  );
}

export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}

export interface Person {
  name: string;
  rosterId: string | null;
}

/**
 * The events that start a game "dealt": everyone seated in a random order with a random legal
 * role, ready for the Storyteller to drag people and tokens into place. Above 15 people, the
 * extra seats get no role (they're likely Travellers); below 5 nobody gets a role.
 */
export function dealGameEvents(
  script: Script,
  people: readonly Person[],
  newId: () => PlayerId,
  random: () => number = Math.random,
): GameEvent[] {
  const seated = shuffle(people, random);
  const deal = randomDeal(script, Math.min(seated.length, MAX_PLAYERS), random) ?? [];
  const events: GameEvent[] = [{ type: 'SeatsArranged', seats: seated.map(() => null) }];
  seated.forEach((person, seatIndex) => {
    const playerId = newId();
    events.push({
      type: 'PlayerSat',
      playerId,
      name: person.name,
      rosterId: person.rosterId,
      seatIndex,
    });
    const dealt = deal[seatIndex];
    if (!dealt) return;
    events.push({ type: 'CharacterAssigned', playerId, characterId: dealt.characterId });
    if (dealt.believedCharacterId) {
      events.push({
        type: 'DrunkCharacterChosen',
        playerId,
        believedCharacterId: dealt.believedCharacterId,
      });
    }
  });
  return events;
}
