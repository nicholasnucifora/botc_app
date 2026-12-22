import { renamePlayersIn } from '../day/note';
import type { GameEvent, LoggedEvent } from '../model/events';
import type { GameState, PersonRef } from '../model/state';
import { applyEvent, replay } from '../reducer';
import { playerLabel, participants } from '../selectors/players';

/**
 * Who a game's people are. It notes who everyone is on the host's players list, so moving it to
 * another host means finding the same people on that host's list.
 */

/** Someone a game notes: a player, whoever ran it, or whoever made its prepared bag. */
export interface Place {
  /** The player's id, or `STORYTELLER` or `BAG_MAKER`. */
  key: string;
  person: PersonRef;
}

export const STORYTELLER = 'the-storyteller';
export const SECOND_STORYTELLER = 'the-second-storyteller';
export const BAG_MAKER = 'the-bag-maker';

/**
 * Everyone in a game: the players in seat order, then the Storyteller and whoever made the bag,
 * if it noted them. Each person is there once: a Storyteller who made the bag too is only there as
 * the Storyteller, and one who was given a seat as well only has that.
 */
export function placesIn(state: GameState): Place[] {
  const places: Place[] = participants(state).map(({ id, name, rosterId }) => ({
    key: id,
    person: { name, rosterId },
  }));
  const add = (key: string, person: PersonRef | null) => {
    if (person && !placeOf(person, places)) places.push({ key, person });
  };
  add(STORYTELLER, state.storyteller);
  add(SECOND_STORYTELLER, state.knaves?.second ?? null);
  add(BAG_MAKER, state.preparedBagBy);
  return places;
}

/** Where someone is in a game: by who they are on the list, or by name if it doesn't say. */
const placeOf = (person: PersonRef, places: readonly Place[]): Place | undefined =>
  places.find(({ person: { rosterId, name } }) =>
    rosterId && person.rosterId
      ? rosterId === person.rosterId
      : name.trim().toLowerCase() === person.name.trim().toLowerCase(),
  );

/**
 * The same game with each person swapped for who they are on another players list, by place (see
 * `placesIn`). Nothing else about it changes: not what happened, nor when. Anyone else it mentions
 * (they were taken out of their seat before it began) keeps their name, but isn't on that list.
 */
export function withPeople(
  log: readonly LoggedEvent[],
  found: ReadonlyMap<string, PersonRef>,
): LoggedEvent[] {
  const places = placesIn(replay(log.map((l) => l.event)));
  const whoIsAt = (key: string | undefined, nameThen: string): PersonRef => {
    const { rosterId = null, name = nameThen } = (key && found.get(key)) || {};
    return { rosterId, name };
  };
  const whoIs = (then: PersonRef) => whoIsAt(placeOf(then, places)?.key, then.name);
  /** The game so far, as it was and as it will be: for the names written into messages. */
  let was: GameState | null = null;
  let now: GameState | null = null;
  const reword = (text: string) =>
    was && now ? renamePlayersIn(text, was, (id) => playerLabel(now!, id)) : text;
  const swapped = (event: GameEvent): GameEvent => {
    switch (event.type) {
      case 'PlayerSeated':
      case 'PlayerSat':
        return { ...event, ...whoIsAt(event.playerId, event.name) };
      case 'PlayerRenamed':
        return { ...event, name: whoIsAt(event.playerId, event.name).name };
      case 'KnavesSet':
      case 'StorytellerSet':
        return { ...event, ...whoIs(event) };
      case 'PreparedBagChosen': {
        // Older games didn't say who made it.
        if (event.preparedByName === undefined) return { ...event, preparedBy: null };
        const maker = whoIs({ rosterId: event.preparedBy ?? null, name: event.preparedByName });
        return { ...event, preparedBy: maker.rosterId, preparedByName: maker.name };
      }
      case 'ZenomancerGoalSet':
        return { ...event, goal: reword(event.goal) };
      case 'ZenomancerCluePrepared':
        return { ...event, clue: reword(event.clue) };
      case 'ZenomancerClueGiven':
        return event.clue ? { ...event, clue: reword(event.clue) } : event;
      case 'SavantTold':
        return { ...event, statements: event.statements.map(reword) };
      case 'AngelConsequenceSet':
        return event.reminder
          ? { ...event, reminder: { ...event.reminder, note: reword(event.reminder.note) } }
          : event;
      case 'LibrarianConsequenceSet':
        return event.reminder && event.reminder !== 'later'
          ? { ...event, reminder: { ...event.reminder, note: reword(event.reminder.note) } }
          : event;
      case 'GameEnded':
        return { ...event, reason: reword(event.reason) };
      default:
        return event;
    }
  };
  return log.map((logged) => {
    const event = swapped(logged.event);
    was = applyEvent(was, logged.event);
    now = applyEvent(now, event);
    return { ...logged, event };
  });
}
