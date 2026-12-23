import type { GameState, PlayerState } from '../model/state';

/**
 * "On your 1st day, publicly guess up to 5 players' characters." Their first day as the Juggler:
 * day 1 if they started as one, or the day after they became one (the Pit-Hag, the Barber) or
 * gained its ability (a Philosopher who chose it, an Apprentice given it). See
 * docs/RULES_SECTS_AND_VIOLETS.md.
 */
export function canJuggleToday(state: GameState, player: PlayerState, day: number): boolean {
  if (!player.alive || (player.gainedAbility ?? player.believedCharacterId) !== 'juggler') {
    return false;
  }
  if (player.gainedAbility === 'juggler') {
    return player.gainedNight === null || player.gainedNight === day;
  }
  // A resurrection starts a new life with this token.
  if (player.newRole) return player.newRole.night === day;
  const became = state.characterChanges.findLast(
    (c) => c.playerId === player.id && c.to === 'juggler',
  );
  if (!became) return day === 1;
  return became.phase.kind === 'night' ? became.phase.night === day : true;
}
