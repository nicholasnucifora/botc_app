import {
  canBeNominated,
  canNominate,
  currentNomination,
  storytellerNominates,
  tracksNominations,
  butcherTurn,
} from './nominations';
import type { GameEvent } from '../model/events';
import type { GameState, PlayerState } from '../model/state';
import type { PlayerId } from '../model/types';
import { executionOn } from '../selectors/life';
import { alignmentOf, appearsAlive, isTraveller, seatedPlayers } from '../selectors/players';
import { possibleAlignments } from '../selectors/registration';
import { hasAbility, abilityWorks } from '../selectors/status';

/** Select once, when the Gnome arrives. Registration is the Storyteller's choice. */
export function amigoChoices(state: GameState, actor: PlayerState) {
  const side = alignmentOf(actor);
  if (actor.characterId !== 'gnome' || !side || !hasAbility(state, actor.id)) return [];
  return seatedPlayers(state).filter(
    (p) =>
      p.id !== actor.id &&
      !state.deaths.some((d) => d.playerId === p.id && d.cause === 'left') &&
      possibleAlignments(state, p).includes(side),
  );
}

function amigoMark(state: GameState, actorId: PlayerId) {
  return state.reminders.find(
    (r) => r.sourceCharacterId === 'gnome' && r.sourcePlayerId === actorId && r.label === 'Amigo',
  );
}

/** Setup can be edited. Once play begins the pair stays the same even if either changes sides. */
export function pendingGnome(state: GameState) {
  return seatedPlayers(state).find((p) => {
    if (p.characterId !== 'gnome' || !hasAbility(state, p.id) || !alignmentOf(p)) return false;
    const mark = amigoMark(state, p.id);
    return (
      !mark ||
      (state.phase.kind === 'setup' && !amigoChoices(state, p).some((c) => c.id === mark.playerId))
    );
  });
}

export function announceAmigo(
  state: GameState,
  actor: PlayerState,
  playerId: PlayerId,
  reminderId: string,
): GameEvent[] {
  if (
    pendingGnome(state)?.id !== actor.id ||
    !amigoChoices(state, actor).some((p) => p.id === playerId)
  )
    return [];
  const old = amigoMark(state, actor.id);
  const events: GameEvent[] = [];
  if (old) events.push({ type: 'ReminderRemoved', reminderId: old.id });
  events.push({
    type: 'ReminderAdded',
    reminderId,
    playerId,
    label: 'Amigo',
    sourcePlayerId: actor.id,
    sourceCharacterId: 'gnome',
    expires: 'never',
  });
  return events;
}

/** Without recorded votes the Storyteller identifies the nominator. With them, only the
 * current nomination qualifies, before the first hand goes up. */
export function gnomeOpportunity(state: GameState, actorId: PlayerId) {
  if (
    state.phase.kind !== 'day' ||
    !state.nominationsOpen ||
    state.result ||
    state.players[actorId]?.characterId !== 'gnome' ||
    !hasAbility(state, actorId)
  )
    return;
  const mark = amigoMark(state, actorId);
  const amigo = mark && state.players[mark.playerId];
  if (!amigo || isTraveller(amigo)) return;
  const day = state.phase.day;
  const vote = currentNomination(state);
  if (executionOn(state, day)) {
    if (!butcherTurn(state)) return;
  } else if (vote?.nomineeId === amigo.id ? vote.byStoryteller : storytellerNominates(state))
    return;
  if (!tracksNominations(state)) return { amigo, manual: true, nominator: undefined };
  if (vote?.nomineeId === amigo.id) {
    const nominator = state.players[vote.nominatorId];
    if (vote.voterIds.length || !nominator || !appearsAlive(nominator)) return;
    return { amigo, manual: false, nominator };
  }
  if (canBeNominated(state, amigo.id, day)) return { amigo, manual: false, nominator: undefined };
}

export function gnomeKillTarget(state: GameState, actorId: PlayerId, targetId: PlayerId) {
  const opportunity = gnomeOpportunity(state, actorId);
  if (!opportunity || !abilityWorks(state, actorId) || state.phase.kind !== 'day') return;
  const allowed = opportunity.manual
    ? canNominate(state, targetId, state.phase.day)
    : opportunity.nominator?.id === targetId;
  if (allowed) return { amigo: opportunity.amigo, nominator: state.players[targetId]! };
}
