import { characterModule } from '../characters/registry';
import type { GameState, PlayerState } from '../model/state';
import type { CharacterId, PlayerId } from '../model/types';
import { characterOf, playerLabel, seatedPlayers } from '../selectors/players';
import { abilityStatus, remindersOn } from '../selectors/status';

/** Everything a character's day notes can look at. */
export interface DayContext {
  state: GameState;
  /** The living player the note is about (for the Drunk: the character they believe they are). */
  player: PlayerState;
  /** Their ability works (sober and healthy). */
  sober: boolean;
  /** Why it doesn't, e.g. "they're the Drunk" or "they're poisoned". Null when sober. */
  impairment: string | null;
  /** "is" normally, "thinks they're" for the Drunk (who only believes they have this role). */
  is: string;
  label(playerId: PlayerId): string;
  /** Living players, not counting Travellers (for Scarlet Woman and win checks). */
  aliveNonTravellers: number;
  /** Whether a reminder with this label from this character is on the player. */
  hasReminder(playerId: PlayerId, characterId: CharacterId, label: string): boolean;
}

export interface DayNotice {
  /** The character the note is about, for its icon. */
  characterId: CharacterId;
  tone: 'info' | 'warning';
  text: string;
}

/**
 * Things to keep an eye on during the day (nominations, votes, executions): Virgin, Slayer,
 * Saint, Butler, vote-changing Travellers, what happens if the Demon dies. Notes about drunk or
 * poisoned players say what that changes.
 */
export function dayNotices(state: GameState): DayNotice[] {
  const players = seatedPlayers(state);
  const alive = players.filter((p) => p.alive);
  const aliveNonTravellers = alive.filter((p) => characterOf(p)?.team !== 'traveller').length;
  const notices: DayNotice[] = [];

  for (const player of alive) {
    const characterId = player.believedCharacterId;
    if (!characterId) continue;
    const status = abilityStatus(state, player.id);
    const impairment = status.drunk
      ? "they're the Drunk"
      : status.poisonedBy
        ? "they're poisoned"
        : null;
    const ctx: DayContext = {
      state,
      player,
      sober: impairment === null,
      impairment,
      is: status.drunk ? "thinks they're" : 'is',
      label: (id) => playerLabel(state, id),
      aliveNonTravellers,
      hasReminder: (id, source, label) =>
        remindersOn(state, id).some((r) => r.sourceCharacterId === source && r.label === label),
    };
    for (const notice of characterModule(characterId).dayNotices?.(ctx) ?? []) {
      notices.push({ characterId, ...notice });
    }
  }
  return notices;
}
