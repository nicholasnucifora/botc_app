import { characterModule } from '../characters/registry';
import type { GameEvent } from '../model/events';
import type { GameState, PlayerState } from '../model/state';
import type { CharacterId, PlayerId } from '../model/types';
import { aliveCount, executionOn } from '../selectors/life';
import { seatedPlayers } from '../selectors/players';
import { abilityStatus, failedGain, hasAbility, impairment } from '../selectors/status';
import { butcherTurn } from './nominations';
import { pendingMoonchild, type DayAction } from './actions';
import { role, who, type NotePart } from './note';

/** Everything a character's day notes can look at. */
export interface DayContext {
  state: GameState;
  /** The living player the note is about (for the Drunk: the character they believe they are). */
  player: PlayerState;
  /** Their ability works (sober and healthy). */
  sober: boolean;
  /** Why it doesn't, e.g. "they're the Drunk" or "they're poisoned". Null when sober. */
  impairment: string | null;
  /**
   * The player, to name in a note: "Ed", or "Ed (thinks they're the [Slayer])" for the Drunk, or
   * "Ed (as the [Slayer])" for a Philosopher who gained it.
   */
  subject: NotePart[];
  /**
   * To start a note with, when their ability doesn't work: "Ed is poisoned", "Ed is drunk", or
   * for the Drunk "Ed thinks they're the [Slayer]". Null when it works.
   */
  impaired: NotePart[] | null;
  /** Living players, not counting Travellers (for Scarlet Woman and win checks). */
  aliveNonTravellers: number;
  /** Someone has already been executed today. */
  executionToday: boolean;
  /** Also true for the Butcher's extra round. */
  executionPossible: boolean;
}

/** The two parts of a day: everyone talks, then nominations. */
export type DayStage = 'discussion' | 'nominations';

export interface DayNotice {
  /** The character the note is about. */
  characterId: CharacterId;
  tone: 'info' | 'warning';
  /** What to watch for: words, players and characters (see NotePart). */
  parts: NotePart[];
  /** Only matters in this part of the day, if different from the rest of the character's notes. */
  when?: DayStage;
  /** A day action it's about, to record right from the note (the Slayer's shot, the Virgin…). */
  act?: NoteAct;
  /** Something to record straight away, with no pop-up (Undo takes it back): a small link. */
  mark?: NoteMark;
}

/** A small link on a note that records something at once, e.g. "Didn't shoot". */
export interface NoteMark {
  label: string;
  /** What it records. */
  events: (newId: () => string) => GameEvent[];
}

/** Recording one of the day's actions from a note, with whoever's doing it already chosen. */
export type NoteAct =
  | { label: string; kind: 'duchess'; actorId?: never; playerId?: never }
  | { label: string; kind: 'matron'; actorId: PlayerId; playerId?: never }
  | {
      /** The button, e.g. "Slayer shot". */
      label: string;
      kind: DayAction['kind'];
      /** The Slayer, Virgin or Gunslinger doing it. */
      actorId?: PlayerId;
      /** Who it happens to, when that's already known (the cursed player, the Tinker). */
      playerId?: PlayerId;
    };

/**
 * Things to keep an eye on in this part of the day: while everyone talks (the Slayer, a Savant's
 * visit), or during nominations (Virgin, Witch, Saint, Butler, vote-changing Travellers). Notes
 * about drunk or poisoned players say what that changes.
 */
export function dayNotices(state: GameState): DayNotice[] {
  // The living, and the dead who have their ability (the Bone Collector gave it back).
  const able = seatedPlayers(state).filter((p) => hasAbility(state, p.id));
  const aliveNonTravellers = aliveCount(state, { travellers: false });
  const executionToday =
    state.phase.kind === 'day' && executionOn(state, state.phase.day) !== undefined;
  const executionPossible = !executionToday || !!butcherTurn(state);
  const stage: DayStage = state.nominationsOpen ? 'nominations' : 'discussion';
  const notices: DayNotice[] = [];

  // A Moonchild chooses after death, outside the ordinary living ability list.
  const pending = pendingMoonchild(state);
  if (pending)
    notices.push({
      characterId: 'moonchild',
      tone: 'warning',
      parts: [
        who(pending),
        ' must publicly choose a living player. Remind them privately if needed.',
      ],
      act: { kind: 'moonchild', actorId: pending.id, label: 'Moonchild chooses' },
    });

  for (const player of able) {
    // A Philosopher acts as what they gained. The Lunatic only thinks they're the Demon: their
    // notes are the Lunatic's.
    const characterId =
      player.gainedAbility ??
      (player.characterId === 'lunatic' ? 'lunatic' : player.believedCharacterId);
    if (!characterId) continue;
    const why = impairment(state, player.id);
    const theDrunk = abilityStatus(state, player.id).isTheDrunk;
    const subject: NotePart[] = theDrunk
      ? [who(player), " (thinks they're the ", role(characterId), ')']
      : player.characterId === characterId || characterId === 'lunatic'
        ? [who(player)]
        : [who(player), ' (as the ', role(characterId), ')'];
    const ctx: DayContext = {
      state,
      player,
      sober: why === null,
      impairment: why,
      subject,
      impaired:
        why === null
          ? null
          : failedGain(state, player.id)
            ? [who(player), ' did not gain this ability']
            : theDrunk
              ? [who(player), " thinks they're the ", role(characterId)]
              : [...subject, why === "they're drunk" ? ' is drunk' : ' is poisoned'],
      aliveNonTravellers,
      executionToday,
      executionPossible,
    };
    const module = characterModule(characterId);
    for (const notice of module.dayNotices?.(ctx) ?? []) {
      const when = notice.when ?? module.dayNoticesWhen;
      if (!when || when === stage) notices.push({ characterId, ...notice });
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
