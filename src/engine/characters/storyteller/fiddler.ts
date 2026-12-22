import type { GameResult, GameState, PlayerState } from '../../model/state';
import { hasLeft } from '../../day/nominations';
import { alignmentOf, characterOf, playerLabel, seatedPlayers } from '../../selectors/players';
import { hasStorytellerCharacter } from '../../selectors/storyteller';

/** Both shows of hands are open to everyone still at the table, including dead players and Travellers. */
export function fiddlerPlayers(state: GameState) {
  return seatedPlayers(state).filter((p) => !hasLeft(state, p.id));
}

export function fiddlerAvailable(state: GameState) {
  return (
    state.phase.kind !== 'setup' &&
    !state.result &&
    !state.fiddler &&
    hasStorytellerCharacter(state, 'fiddler')
  );
}

/** A handover leaves the current Demon in charge. A game continuing without a living Demon
 * can still have a dead Demon at the table. Ask the Storyteller if there are several. */
export function fiddlerDemons(state: GameState) {
  const demons = fiddlerPlayers(state).filter((p) => characterOf(p)?.team === 'demon');
  const living = demons.filter((p) => p.alive);
  return living.length ? living : demons;
}

function opposing(a: PlayerState, b: PlayerState) {
  const first = alignmentOf(a),
    second = alignmentOf(b);
  return first !== null && second !== null && first !== second;
}

export function canCallFiddler(state: GameState, demonId: string) {
  return fiddlerAvailable(state) && hasFiddlerOpponent(state, demonId);
}

export function hasFiddlerOpponent(state: GameState, demonId?: string) {
  const players = fiddlerPlayers(state);
  return fiddlerDemons(state).some(
    (demon) => (!demonId || demon.id === demonId) && players.some((p) => opposing(demon, p)),
  );
}

/** Public eligibility only. Even a same-team pick gets the identical locked handback. */
export function canPickFiddler(state: GameState, id: string) {
  const f = state.fiddler;
  return !!f && !f.playerId && f.demonId !== id && !hasLeft(state, id);
}

/** Check true teams only once the phone is back. Use seat order so 'first' never identifies the Demon. */
export function fiddlerPair(state: GameState): [PlayerState, PlayerState] | null {
  const f = state.fiddler;
  if (!f?.playerId) return null;
  const [a, b] = fiddlerPlayers(state).filter((p) => p.id === f.demonId || p.id === f.playerId);
  return a && b && opposing(a, b) ? [a, b] : null;
}

/** Count each contestant's hands independently. No abilities, executions or ghost tokens. */
export function fiddlerResult(state: GameState): GameResult | null {
  const hands = state.fiddler?.hands;
  const pair = fiddlerPair(state);
  if (!hands || !pair || hands[0] === null || hands[1] === null) return null;
  const [a, b] = hands;
  const tied = a === b;
  const winner = tied ? 'evil' : alignmentOf(pair[a > b ? 0 : 1])!;
  const scores = pair.map((p, i) => playerLabel(state, p.id) + ' ' + hands[i]).join(' · ');
  return { winner, reason: `Fiddler · ${scores}.${tied ? ' Evil wins the tie.' : ''}` };
}
