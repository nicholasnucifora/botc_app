import type { GameState, PlayerState, Reminder } from '../model/state';
import type { PlayerId } from '../model/types';

/**
 * Whether a player's ability is working right now. Drunk and poisoned players have no ability,
 * but think they do, and the Storyteller runs them as if they do.
 */
export interface AbilityStatus {
  drunk: boolean;
  /** The reminder poisoning them, if any. */
  poisonedBy: Reminder | null;
}

export function abilityStatus(state: GameState, playerId: PlayerId): AbilityStatus {
  const player = state.players[playerId];
  return {
    drunk: player?.characterId === 'drunk',
    poisonedBy:
      state.reminders.find(
        (r) => r.playerId === playerId && r.label === 'Poisoned' && reminderActive(state, r),
      ) ?? null,
  };
}

/** True when the player is sober and healthy, so their ability works. */
export function abilityWorks(state: GameState, playerId: PlayerId): boolean {
  const status = abilityStatus(state, playerId);
  return !status.drunk && !status.poisonedBy;
}

/**
 * A reminder only has an effect while the player who placed it still has that ability: alive,
 * still that character. (E.g. the Poisoner dies or becomes the Imp: their poison ends.)
 */
export function reminderActive(state: GameState, reminder: Reminder): boolean {
  if (!reminder.sourcePlayerId) return true;
  const source: PlayerState | undefined = state.players[reminder.sourcePlayerId];
  return !!source && source.alive && source.characterId === reminder.sourceCharacterId;
}

/** Active reminders on a player. */
export function remindersOn(state: GameState, playerId: PlayerId): Reminder[] {
  return state.reminders.filter((r) => r.playerId === playerId && reminderActive(state, r));
}
