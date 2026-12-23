import type { GameState } from '../../model/state';
import type { GameEvent } from '../../model/events';
import { nearestTownsfolk } from '../../selectors/players';
import { abilityWorks } from '../../selectors/status';

/** Reconsider this poison only when the original pick is no longer an eligible neighbour. */
export function movedPoison(state: GameState) {
  if (state.result || state.phase.kind === 'setup') return;
  for (const r of state.reminders) {
    const minionId = r.linkedMinionId;
    if (!minionId || !state.seating.includes(minionId) || !r.sourcePlayerId) continue;
    // The Bone Collector can independently restore the Minion, but only the original
    // living Vigormortis can sustain this particular poison.
    const source = state.players[r.sourcePlayerId];
    if (!source?.alive || source.characterId !== 'vigormortis' || !abilityWorks(state, source.id))
      continue;
    const options = nearestTownsfolk(state, minionId);
    if (options.length && !options.includes(r.playerId)) return { r, minionId, options };
  }
}

export function movePoison(state: GameState, playerId: string, newId: () => string): GameEvent[] {
  const move = movedPoison(state);
  if (!move?.options.includes(playerId)) return [];
  const { r, minionId } = move;
  return [
    { type: 'ReminderRemoved', reminderId: r.id },
    {
      type: 'ReminderAdded',
      reminderId: newId(),
      sourceCharacterId: 'vigormortis',
      sourcePlayerId: r.sourcePlayerId,
      linkedMinionId: minionId,
      playerId,
      label: 'Poisoned',
      expires: 'never',
    },
  ];
}
