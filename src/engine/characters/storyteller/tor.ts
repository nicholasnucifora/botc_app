import type { Death, GameState } from '../../model/state';
import { samePhase } from '../../selectors/life';
import { hiddenIdentities } from '../../selectors/storyteller';
import { pendingHindu } from './hindu';

export type TorDeath = Death & { tor: NonNullable<Death['tor']> };

/** Night deaths normally wait for Tor's slot. Hindu needs the old identity first. */
export function immediateTorDeath(state: GameState) {
  const next = pendingTorReveal(state);
  if (!next) return;
  const first = pendingHindu(state);
  if (!first || first === next) return next;
}

/** Older games could show multiple Tor cards before returning the first player.
 * Accept those records on replay, but sequence new visits via immediateTorDeath. */
export function pendingTorReveal(state: GameState) {
  if (!hiddenIdentities(state)) return;
  return state.deaths.find(
    (d): d is TorDeath =>
      !!d.tor &&
      !d.tor.told &&
      samePhase(d.phase, state.phase) &&
      (d.phase.kind === 'day' || (!!d.hindu && !d.hindu.travellerId)) &&
      state.seating.includes(d.playerId),
  );
}

export function torPickPrompt(count: number) {
  return count === 1 ? 'Choose a player' : `Choose ${count} players`;
}
