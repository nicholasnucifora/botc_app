import type { GameState, PlayerState } from '../model/state';

/**
 * "On your 1st day, publicly guess up to 5 players' characters." Their first day as the Juggler:
 * day 1 if they started as one, or the day after they became one (the Pit-Hag, the Barber, a
 * Philosopher who chose it). See docs/RULES_SECTS_AND_VIOLETS.md.
 */
export function canJuggleToday(state: GameState, player: PlayerState, day: number): boolean {
  if (!player.alive || (player.gainedAbility ?? player.believedCharacterId) !== 'juggler') {
    return false;
  }
  if (player.gainedAbility === 'juggler') {
    const chose = state.completedSteps.find(
      (s) =>
        s.stepId === player.characterId &&
        s.result.kind === 'picked' &&
        s.result.characterId === 'juggler',
    );
    return chose === undefined || chose.night === day;
  }
  const became = state.characterChanges.findLast(
    (c) => c.playerId === player.id && c.to === 'juggler',
  );
  if (!became) return day === 1;
  return became.phase.kind === 'night' ? became.phase.night === day : true;
}
