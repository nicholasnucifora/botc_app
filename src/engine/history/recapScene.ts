import { named, note, strong, type Emphasis, type NotePart } from '../day/note';
import type { GameEvent } from '../model/events';
import type { GameState } from '../model/state';
import type { Alignment, CharacterId, PlayerId } from '../model/types';
import { nightContext } from '../night/brief';
import { alignmentOf } from '../selectors/players';
import { abilityStatus, pukkaDeathClue } from '../selectors/status';

/** One beat of the review: what to say about something that happened. */
export interface Told {
  /** What it's about: "Empath", "Execution". */
  title: string;
  /** The token that leads it: the character whose ability it was, or who it happened to. */
  icon?: RecapIcon;
  /** What happened, the main thing first. Players come with who they were at the time. */
  lines: NotePart[][];
  /** Why it might not mean what it says: they were drunk or poisoned, or the Vortox was in play. */
  note?: NotePart[];
  /** Beats that are shown in their own way: the grimoire to start, who joined, and who won. */
  kind?: 'start' | 'joined' | 'over';
  /** For "over": who won. */
  winner?: Alignment;
}

export interface RecapIcon {
  characterId: CharacterId;
  alignment?: Alignment | null;
  /** Under a shroud: this is how they died. */
  dead?: boolean;
}

type EventOf<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

/**
 * One Storyteller action, ready to be told: who everyone was just before it, and its events. Each
 * event is told once: the main line takes the ones it covers, and `rest` says whatever's left that
 * matters (a new Demon, someone drunk from now on), so nothing important goes missing.
 */
export interface Scene {
  before: GameState;
  after: GameState;
  /** An explicit intervention takes precedence over inferring a possible save. */
  intervention: (id: PlayerId) => boolean;
  /** The same moment, told by a beat that this token leads, so what it shows isn't said again. */
  ledBy: (icon: CharacterId, player: PlayerId | null) => Scene;
  /** A player, with the icon of who they were then (unless it's the one leading the beat). */
  who: (id: PlayerId) => NotePart;
  /** "[Chef] Ann, [Imp] Ben and [Monk] Cat" */
  everyone: (ids: readonly PlayerId[]) => NotePart[];
  /** " (the [Monk] Monk)": whose doing it was. Nothing if its token leads the beat. */
  because: (characterId: CharacterId) => NotePart[];
  /** Takes the events of a type (that `which` is true for): the line being written covers them. */
  take: <T extends GameEvent['type']>(type: T, which?: (e: EventOf<T>) => boolean) => EventOf<T>[];
  /** A line for each thing that isn't told yet. */
  rest: () => NotePart[][];
}

const toned =
  (tone: Emphasis) =>
  (...parts: NotePart[]): NotePart => ({ em: parts, tone });

/** Yes, right, alive. */
export const positive = toned('positive');
/** No, wrong, dead. */
export const negative = toned('negative');
/** What someone was told or given. */
export const info = toned('info');
/** "good" or "evil", in its colour. */
export const side = (alignment: Alignment): NotePart => ({ em: [alignment], tone: alignment });

export const died = negative('died');

export function sceneOf(before: GameState, after: GameState, events: readonly GameEvent[]): Scene {
  const targets = new Set(
    events.flatMap((e) =>
      e.type === 'AttackChanged'
        ? [e.targetId]
        : e.type === 'StormCatcherSaved' || e.type === 'TeaLadySaved'
          ? [e.playerId]
          : [],
    ),
  );
  return sceneLed(before, after, new Set(events), null, (id) => targets.has(id));
}

function sceneLed(
  before: GameState,
  after: GameState,
  /** Shared by every telling of the same moment. */
  untold: Set<GameEvent>,
  led: { icon: CharacterId; player: PlayerId | null } | null,
  intervention: Scene['intervention'],
): Scene {
  const who = (id: PlayerId): NotePart => {
    const player = before.players[id] ?? after.players[id];
    if (!player) return { player: id };
    const { characterId } = player;
    return id === led?.player && characterId === led.icon
      ? { player: id, role: false }
      : { player: id, as: { characterId, alignment: alignmentOf(player) } };
  };
  const scene: Scene = {
    before,
    after,
    intervention,
    ledBy: (icon, player) => sceneLed(before, after, untold, { icon, player }, intervention),
    who,
    everyone: (ids) =>
      ids.flatMap((id, i) => [
        ...(i === 0 ? [] : [i === ids.length - 1 ? ' and ' : ', ']),
        who(id),
      ]),
    because: (characterId) => (characterId === led?.icon ? [] : note` (the ${named(characterId)})`),
    take: <T extends GameEvent['type']>(type: T, which?: (e: EventOf<T>) => boolean) => {
      const found = [...untold].filter(
        (e): e is EventOf<T> => e.type === type && (!which || which(e as EventOf<T>)),
      );
      found.forEach((e) => untold.delete(e));
      return found;
    },
    rest: () => {
      const left = [...untold];
      untold.clear();
      return left.flatMap((e) => {
        const line = consequence(e, scene);
        return line ? [line] : [];
      });
    },
  };
  return scene;
}

/** Something that came of what happened, if it's worth saying. */
function consequence(e: GameEvent, scene: Scene): NotePart[] | null {
  const { before, after, who } = scene;
  switch (e.type) {
    case 'PlayerDied':
      return note`${who(e.playerId)} ${died}`;
    case 'PlayerSeemedToDie':
      return note`${who(e.playerId)} ${seemedToDie}`;
    case 'PlayerResurrected':
      return note`${who(e.playerId)} ${positive('came back to life')}`;
    case 'CharacterChanged': {
      const sideOf = (state: GameState) => {
        const player = state.players[e.playerId];
        return player ? alignmentOf(player) : null;
      };
      const now = sideOf(after);
      return note`${who(e.playerId)} ${strong('became the ', named(e.characterId))}${
        now && now !== sideOf(before) ? note`, now ${side(now)}` : []
      }`;
    }
    case 'AlignmentChanged':
      return note`${who(e.playerId)} turned ${side(e.alignment)}${e.cause === 'revolutionary' ? scene.because('revolutionary') : []}`;
    case 'AbilityGained':
      return note`${who(e.playerId)} gained the ${named(e.characterId)}'s ability`;
    case 'MastermindTriggered':
      return note`The ${named('mastermind')} ${strong('keeps the game going')} for one more day`;
    case 'ReminderAdded':
      return lasting(e, scene);
    default:
      return null;
  }
}

/** A reminder that says something new. Most just mark what's been said (Safe, Master, No Ability). */
function lasting(
  reminder: EventOf<'ReminderAdded'>,
  { who, because, after }: Scene,
): NotePart[] | null {
  const them = who(reminder.playerId);
  const drunk = strong('drunk');
  const poisoned = strong('poisoned');
  switch (`${reminder.sourceCharacterId}: ${reminder.label}`) {
    case 'fibbin: No Ability':
      return note`${them} got ${strong('incorrect information')}${because('fibbin')}`;
    case 'gnome: Amigo':
      return note`${them} was announced as the Gnome’s amigo`;
    case 'cacklejack: Not Me':
      return note`${them} was marked “Not Me”${because('cacklejack')}`;
    case 'sweetheart: Drunk':
      return note`${them} is ${drunk} from now on${because('sweetheart')}`;
    case 'philosopher: Drunk':
      return note`${them} is ${drunk}: the ${named('philosopher')} has their ability`;
    case 'courtier: Drunk':
      return note`${them} is ${drunk} for 3 nights and 3 days`;
    case 'goon: Drunk':
      return note`${them} is ${drunk} until dusk${because('goon')}`;
    case 'minstrel: Everyone Is Drunk':
      return note`Everyone else is ${drunk} until dusk tomorrow${because('minstrel')}`;
    case 'snakecharmer: Poisoned':
      return note`${them} is ${poisoned} for the rest of the game`;
    case 'vigormortis: Poisoned':
      if (abilityStatus(after, reminder.playerId).poisonedBy?.id !== reminder.reminderId)
        return note`${them} was marked for poison${because('vigormortis')}`;
      return note`${them} is ${poisoned}${because('vigormortis')}`;
    case 'vigormortis: Has Ability':
      return note`${them} keeps their ability while the ${named('vigormortis')} lives`;
    default:
      return null;
  }
}

/** The Zombuul's first death (its icon is by its name already): "Zoe seemed to die, but lives on". */
export const seemedToDie = note`${strong('seemed to die')}, but lives on`;

/**
 * Why what a player was told may be false, or what they did came to nothing. Undefined if their
 * ability worked.
 */
export function flawOf(
  state: GameState,
  playerId: PlayerId,
  used: 'info' | 'effect',
): NotePart[] | undefined {
  const player = state.players[playerId];
  if (!player) return undefined;
  const { sober, falseInfo } = nightContext(state, 0, player, () => '');
  if (used === 'info' && falseInfo) {
    return note`${strong('Had to be false')} (the ${named('vortox')})`;
  }
  if (sober) return undefined;
  if (used === 'info' && pukkaDeathClue(state, player))
    return note`${strong('Poisoned')} (the ${named('pukka')}): may be false`;
  const so = used === 'info' ? 'may be false' : 'no effect';
  const { isTheDrunk, drunkBy, poisonedBy } = abilityStatus(state, playerId);
  if (isTheDrunk) return note`${strong('The Drunk')}: ${so}`;
  const by = drunkBy ?? poisonedBy;
  return by
    ? note`${strong(drunkBy ? 'Drunk' : 'Poisoned')} (the ${named(by.sourceCharacterId)}): ${so}`
    : // A Philosopher who was drunk or poisoned when they chose only thinks they have the ability.
      note`${strong('They never really had it')}: ${so}`;
}
