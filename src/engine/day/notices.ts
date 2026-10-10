import { characterModule } from '../characters/registry';
import type { GameState, PlayerState } from '../model/state';
import type { CharacterId, PlayerId } from '../model/types';
import { aliveCount, executionOn } from '../selectors/life';
import { playerLabel, seatedPlayers } from '../selectors/players';
import { abilityStatus, impairment } from '../selectors/status';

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
  /** Someone has already been executed today (so there can't be another execution). */
  executionToday: boolean;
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
  const alive = seatedPlayers(state).filter((p) => p.alive);
  const aliveNonTravellers = aliveCount(state, { travellers: false });
  const executionToday =
    state.phase.kind === 'day' && executionOn(state, state.phase.day) !== undefined;
  const notices: DayNotice[] = [];

  for (const player of alive) {
    // The Lunatic only thinks they're the Demon: their notes are the Lunatic's.
    const characterId = player.characterId === 'lunatic' ? 'lunatic' : player.believedCharacterId;
    if (!characterId) continue;
    const why = impairment(state, player.id);
    const ctx: DayContext = {
      state,
      player,
      sober: why === null,
      impairment: why,
      is: abilityStatus(state, player.id).isTheDrunk ? "thinks they're" : 'is',
      label: (id) => playerLabel(state, id),
      aliveNonTravellers,
      executionToday,
    };
    for (const notice of characterModule(characterId).dayNotices?.(ctx) ?? []) {
      notices.push({ characterId, ...notice });
    }
  }
  // Fabled and Loric that matter by day (no player holds them).
  for (const id of state.storytellerCharacters) {
    for (const notice of characterModule(id).tableNotices?.(state) ?? []) {
      notices.push({ characterId: id, ...notice });
    }
  }
  return notices;
}
