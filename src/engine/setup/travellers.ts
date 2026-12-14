import { findCharacter, getCharacter } from '../../data/characters';
import type { CharacterDef } from '../../data/schema';
import type { GameEvent } from '../model/events';
import type { GameState, TravellerPlan } from '../model/state';
import type { CharacterId, PlayerId } from '../model/types';
import { applyEvent } from '../reducer';
import { seatedPlayers } from '../selectors/players';
import { bagEvents, effectiveBag } from './bag';
import { MIN_PLAYERS } from './counts';

/**
 * Who each Traveller is for, while a game's being set up. Officially, someone who has to leave
 * early is given one (the game can go on without a Traveller, but not without its Demon), and
 * they choose which. The user's group also plays with a Traveller going to someone at random:
 * that one's in the bag, and whoever draws it plays it. Each Traveller is one or the other, so a
 * game can have both.
 */

const isTravellerId = (id: CharacterId) => findCharacter(id)?.team === 'traveller';

const holderOf = (state: GameState, characterId: CharacterId) =>
  seatedPlayers(state).find((p) => p.characterId === characterId);

/** The Travellers in the bag, in the order they were added. */
export function travellersInBag(state: GameState): CharacterDef[] {
  return effectiveBag(state).characterIds.filter(isTravellerId).map(getCharacter);
}

/** The Traveller this person's been given, if they have: they don't draw a character. */
export function travellerGivenTo(state: GameState, playerId: PlayerId): CharacterId | null {
  const found = Object.entries(state.travellerPlans).find(([, plan]) => plan.playerId === playerId);
  return found?.[0] ?? null;
}

/** Whether there are enough people for one more Traveller: at least 5 others have to play. */
export function roomForTraveller(state: GameState): boolean {
  return state.seats.length - travellersInBag(state).length > MIN_PLAYERS;
}

/**
 * Says who a Traveller is for and which side they're on, adding it to the bag if it isn't in
 * there. One for someone in particular goes straight to them, and what they had goes back in to
 * be dealt again. Only deciding the side moves nobody's character.
 */
export function travellerEvents(
  state: GameState,
  characterId: CharacterId,
  plan: TravellerPlan,
  random: () => number = Math.random,
): GameEvent[] {
  const events: GameEvent[] = [{ type: 'TravellerPlanned', characterId, ...plan }];
  const planned = events.reduce(applyEvent, state);
  const bag = effectiveBag(state);
  const holder = holderOf(state, characterId);

  const added = !bag.characterIds.includes(characterId);
  /** It was for one person, and now anyone could get it. */
  const released =
    !added && plan.playerId === null && !!state.travellerPlans[characterId]?.playerId;
  const moves = plan.playerId !== null && holder?.id !== plan.playerId;
  if (added || released || moves) {
    const withIt = (ids: readonly CharacterId[]) => (added ? [...ids, characterId] : [...ids]);
    events.push(
      ...bagEvents(
        planned,
        { ...bag, characterIds: withIt(bag.characterIds), pinned: withIt(bag.pinned) },
        random,
      ),
    );
  }
  if (released && holder) {
    // Dealt again: anyone who hasn't been given one could have it now (the same person too).
    const anyone = seatedPlayers(planned).filter((p) => !travellerGivenTo(planned, p.id));
    const to = anyone[Math.floor(random() * anyone.length)];
    if (to && to.id !== holder.id) {
      events.push({ type: 'CharactersSwapped', playerIds: [holder.id, to.id] });
    }
  }
  // Whoever has it now is on the side you chose.
  const has = holderOf(events.reduce(applyEvent, state), characterId);
  if (has && plan.alignment && plan.alignment !== has.travellerAlignment) {
    events.push({ type: 'TravellerAlignmentSet', playerId: has.id, alignment: plan.alignment });
  }
  return events;
}

/** Takes a Traveller out again. Whoever had it is dealt something else, if there's anything left. */
export function withoutTravellerEvents(
  state: GameState,
  characterId: CharacterId,
  random: () => number = Math.random,
): GameEvent[] {
  const bag = effectiveBag(state);
  const without = (ids: readonly CharacterId[]) => ids.filter((id) => id !== characterId);
  return bagEvents(
    state,
    { ...bag, characterIds: without(bag.characterIds), pinned: without(bag.pinned) },
    random,
  );
}

/**
 * Takes someone out of the game. A Traveller that was given to them goes too, so everyone else's
 * characters still add up.
 */
export function removePlayerEvents(
  state: GameState,
  playerId: PlayerId,
  random: () => number = Math.random,
): GameEvent[] {
  const removed: GameEvent = { type: 'PlayerRemoved', playerId };
  const given = travellerGivenTo(state, playerId);
  if (!given) return [removed];
  return [removed, ...withoutTravellerEvents(applyEvent(state, removed), given, random)];
}
