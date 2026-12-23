import type { GameEvent } from '../model/events';
import type { CompletedStep, GameState, PlayerState } from '../model/state';
import { alignmentOf, characterOf, seatedPlayers, stepActor, stepCharacterId } from './players';

const participant = (p: PlayerState) => ({
  id: p.id,
  characterId: p.characterId,
  evil: alignmentOf(p) === 'evil',
});

/** Actions are logged after their effects. Use the table that made the choice.
 * Older games can lack a waking player, so recover one only from the matching slot.
 */
export function nightAction(
  state: GameState,
  event: Extract<GameEvent, { type: 'NightStepCompleted' }>,
): CompletedStep['action'] {
  const { result, stepId, wokePlayerId } = event;
  if (!['choice', 'picked', 'number', 'yesno', 'character', 'pair'].includes(result.kind)) return;
  const role = stepCharacterId(stepId);
  if (stepId.startsWith('choose-') || role === 'barista' || role === 'cacklejack') return;
  const before = state.beforeStepPlayers ? { ...state, players: state.beforeStepPlayers } : state;
  let actor = wokePlayerId
    ? before.players[wokePlayerId]
    : wokePlayerId === undefined
      ? stepActor(before, stepId)
      : undefined;
  if (role === 'barber') {
    const pick = state.completedSteps.find(
      (s) => s.night === event.night && s.stepId === 'choose-' + stepId,
    );
    const demons = seatedPlayers(before).filter((p) => p.alive && characterOf(p)?.team === 'demon');
    actor =
      pick?.result.kind === 'choice'
        ? before.players[pick.result.playerIds[0] ?? '']
        : demons.length === 1
          ? demons[0]
          : undefined;
  }
  if (!actor) return;
  // A shown token (e.g. Undertaker) is not necessarily a player choice.
  const ids =
    'playerIds' in result && (result.kind !== 'character' || role === 'ravenkeeper')
      ? (result.playerIds ?? [])
      : [];
  const targets = ids.flatMap((id) =>
    before.players[id] ? [participant(before.players[id]!)] : [],
  );
  return { actor: participant(actor), targets };
}
