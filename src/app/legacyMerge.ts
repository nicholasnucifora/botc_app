import { placesIn, withPeople } from '../engine/history/people';
import type { PersonRef } from '../engine/model/state';
import { replay } from '../engine/reducer';
import type { Friend, PreparedBag } from './persistence/db';
import type { SavedGame } from './persistence/saveFormat';

/**
 * Bringing what a phone saved before hosts existed into a host that already has players (its
 * games, players and prepared bags): the same people mustn't end up on the host's list twice, or
 * their games and stats would be split between the two.
 */

/** Who's who between this phone's older players and a host's players list (`matchPlayers`). */
export interface PlayerMatch {
  /** On both lists, by the same name: their id on this phone → the host's player. */
  matched: ReadonlyMap<string, Friend>;
  /** Only on this phone: they'd be added to the host's list. */
  joining: readonly Friend[];
}

/**
 * One of this phone's games, with the people in it as they are on the host's list (see
 * `withPeople`). Nothing else about it changes. A game that can't be replayed stays as it is.
 */
export function bringGame(game: SavedGame, { matched }: PlayerMatch): SavedGame {
  let places: ReturnType<typeof placesIn>;
  try {
    places = placesIn(replay(game.events.map((e) => e.event)));
  } catch {
    return game;
  }
  const theirs = ({ rosterId }: PersonRef) => (rosterId ? matched.get(rosterId) : undefined);
  if (!places.some(({ person }) => theirs(person))) return game;
  const found = new Map<string, PersonRef>(
    places.map(({ key, person }) => {
      const friend = theirs(person);
      return [key, friend ? { rosterId: friend.id, name: friend.name } : person];
    }),
  );
  return { ...game, events: withPeople(game.events, found) };
}

/**
 * One of this phone's prepared bags, with whoever made it as they are on the host's list. A bag
 * from before bags had owners was the Storyteller's (whoever typed their name in back then).
 */
export function bringBag(
  bag: PreparedBag,
  { matched }: PlayerMatch,
  storyteller: string | null,
): PreparedBag {
  const preparedBy =
    bag.preparedBy === null ? storyteller : (matched.get(bag.preparedBy)?.id ?? bag.preparedBy);
  return { ...bag, preparedBy };
}
