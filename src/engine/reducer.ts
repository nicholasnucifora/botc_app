import type { GameEvent } from './model/events';
import type { GameState, PlayerState } from './model/state';
import type { PlayerId } from './model/types';

/** Thrown when the event log can't be replayed: a bug or a corrupted save, never user error. */
export class InvalidEventError extends Error {
  constructor(event: GameEvent, reason: string) {
    super(`Can't apply ${event.type}: ${reason}`);
    this.name = 'InvalidEventError';
  }
}

/** Rebuilds the game state from its full event log. */
export function replay(events: readonly GameEvent[]): GameState {
  let state: GameState | null = null;
  for (const event of events) state = applyEvent(state, event);
  if (!state) throw new Error('Cannot replay an empty event log');
  return state;
}

/** Applies one event. Pure: returns a new state and never mutates the old one. */
export function applyEvent(state: GameState | null, event: GameEvent): GameState {
  if (event.type === 'GameCreated') {
    if (state) throw new InvalidEventError(event, 'game already exists');
    return {
      id: event.gameId,
      scriptId: event.scriptId,
      phase: { kind: 'setup' },
      seats: [],
      seating: [],
      storytellerSlot: null,
      players: {},
      bag: null,
      redHerringId: null,
      bluffs: [],
      startingInfo: {},
      reminders: [],
      completedSteps: [],
    };
  }
  if (!state) throw new InvalidEventError(event, 'no GameCreated event first');

  switch (event.type) {
    case 'PlayerSeated': {
      if (state.players[event.playerId]) throw new InvalidEventError(event, 'player exists');
      const player = newPlayer(event.playerId, event.name, null);
      return withSeats(
        { ...state, players: { ...state.players, [event.playerId]: player } },
        insertAt(state.seats, event.seatIndex, event.playerId),
      );
    }
    case 'PlayerSat': {
      if (state.players[event.playerId]) throw new InvalidEventError(event, 'player exists');
      if (state.seats[event.seatIndex] !== null) {
        throw new InvalidEventError(event, `seat ${event.seatIndex + 1} isn't empty`);
      }
      const seats = [...state.seats];
      seats[event.seatIndex] = event.playerId;
      const player = newPlayer(event.playerId, event.name, event.rosterId);
      return withSeats(
        { ...state, players: { ...state.players, [event.playerId]: player } },
        seats,
      );
    }
    case 'SeatsArranged': {
      const placed = event.seats.filter((id): id is string => id !== null);
      const current = Object.keys(state.players);
      if (
        placed.length !== current.length ||
        new Set(placed).size !== placed.length ||
        placed.some((id) => !state.players[id])
      ) {
        throw new InvalidEventError(event, 'must place every current player exactly once');
      }
      return withSeats(state, [...event.seats]);
    }
    case 'PlayerUnseated': {
      requirePlayer(state, event, event.playerId);
      return withoutPlayer(
        state,
        event.playerId,
        state.seats.map((id) => (id === event.playerId ? null : id)),
      );
    }
    case 'StorytellerPositioned':
      return { ...state, storytellerSlot: event.slot };
    case 'CharactersSwapped': {
      const [a, b] = event.playerIds.map((id) => requirePlayer(state, event, id));
      const roleOf = (p: PlayerState) => ({
        characterId: p.characterId,
        believedCharacterId: p.believedCharacterId,
        travellerAlignment: p.travellerAlignment,
      });
      return {
        ...state,
        players: {
          ...state.players,
          [a!.id]: { ...a!, ...roleOf(b!) },
          [b!.id]: { ...b!, ...roleOf(a!) },
        },
      };
    }
    case 'PlayerRenamed':
      return updatePlayer(state, event, (p) => ({ ...p, name: event.name }));
    case 'PlayerMoved': {
      requirePlayer(state, event, event.playerId);
      const without = state.seats.filter((id) => id !== event.playerId);
      return withSeats(state, insertAt(without, event.seatIndex, event.playerId));
    }
    case 'PlayerRemoved': {
      requirePlayer(state, event, event.playerId);
      return withoutPlayer(
        state,
        event.playerId,
        state.seats.filter((id) => id !== event.playerId),
      );
    }
    case 'CharacterAssigned':
      return updatePlayer(state, event, (p) => ({
        ...p,
        characterId: event.characterId,
        // The Drunk's believed character is chosen separately (DrunkCharacterChosen).
        believedCharacterId: event.characterId === 'drunk' ? null : event.characterId,
      }));
    case 'CharacterCleared':
      return updatePlayer(state, event, (p) => ({
        ...p,
        characterId: null,
        believedCharacterId: null,
        travellerAlignment: null,
      }));
    case 'BagChosen':
      return {
        ...state,
        bag: { characterIds: [...event.characterIds], drunkBelieves: event.drunkBelieves },
      };
    case 'DrunkCharacterChosen':
      return updatePlayer(state, event, (p) => {
        if (p.characterId !== 'drunk')
          throw new InvalidEventError(event, 'player is not the Drunk');
        return { ...p, believedCharacterId: event.believedCharacterId };
      });
    case 'TravellerAlignmentSet':
      return updatePlayer(state, event, (p) => ({ ...p, travellerAlignment: event.alignment }));
    case 'RedHerringSet':
      if (event.playerId !== null) requirePlayer(state, event, event.playerId);
      return { ...state, redHerringId: event.playerId };
    case 'BluffsSet':
      return { ...state, bluffs: [...event.characterIds] };
    case 'StartingInfoSet':
      for (const id of event.playerIds) requirePlayer(state, event, id);
      return {
        ...state,
        startingInfo: {
          ...state.startingInfo,
          [event.characterId]: {
            shownCharacterId: event.shownCharacterId,
            playerIds: [...event.playerIds],
          },
        },
      };
    case 'StartingInfoCleared': {
      const startingInfo = { ...state.startingInfo };
      delete startingInfo[event.characterId];
      return { ...state, startingInfo };
    }
    case 'NightStarted': {
      const expected =
        state.phase.kind === 'setup' ? 1 : state.phase.kind === 'day' ? state.phase.day + 1 : null;
      if (event.night !== expected)
        throw new InvalidEventError(event, `expected night ${expected}`);
      return {
        ...state,
        phase: { kind: 'night', night: event.night },
        reminders: state.reminders.filter((r) => r.expires !== 'dusk'),
      };
    }
    case 'NightStepCompleted': {
      if (state.phase.kind !== 'night' || state.phase.night !== event.night) {
        throw new InvalidEventError(event, `it isn't night ${event.night}`);
      }
      if (state.completedSteps.some((s) => s.night === event.night && s.stepId === event.stepId)) {
        throw new InvalidEventError(event, `step ${event.stepId} already completed`);
      }
      const step = { night: event.night, stepId: event.stepId, result: event.result };
      return { ...state, completedSteps: [...state.completedSteps, step] };
    }
    case 'DawnReached':
      if (state.phase.kind !== 'night' || state.phase.night !== event.night) {
        throw new InvalidEventError(event, `it isn't night ${event.night}`);
      }
      return {
        ...state,
        phase: { kind: 'day', day: event.night },
        reminders: state.reminders.filter((r) => r.expires !== 'dawn'),
      };
    case 'ReminderAdded': {
      requirePlayer(state, event, event.playerId);
      const { reminderId, playerId, label, sourceCharacterId, sourcePlayerId, expires } = event;
      const reminder = {
        id: reminderId,
        playerId,
        label,
        sourceCharacterId,
        sourcePlayerId,
        expires,
      };
      return { ...state, reminders: [...state.reminders, reminder] };
    }
    case 'ReminderRemoved':
      return { ...state, reminders: state.reminders.filter((r) => r.id !== event.reminderId) };
    default:
      return assertNever(event);
  }
}

function newPlayer(id: PlayerId, name: string, rosterId: string | null): PlayerState {
  return {
    id,
    name,
    rosterId,
    characterId: null,
    believedCharacterId: null,
    travellerAlignment: null,
    alive: true,
  };
}

/** Sets the seat layout, keeping the compact clockwise `seating` in step with it. */
function withSeats(state: GameState, seats: Array<PlayerId | null>): GameState {
  return { ...state, seats, seating: seats.filter((id): id is PlayerId => id !== null) };
}

/** Removes a player and everything that refers to them. */
function withoutPlayer(
  state: GameState,
  playerId: PlayerId,
  seats: Array<PlayerId | null>,
): GameState {
  const players = { ...state.players };
  delete players[playerId];
  const startingInfo = Object.fromEntries(
    Object.entries(state.startingInfo).map(([k, info]) => [
      k,
      { ...info, playerIds: info.playerIds.filter((id) => id !== playerId) },
    ]),
  );
  return withSeats(
    {
      ...state,
      players,
      redHerringId: state.redHerringId === playerId ? null : state.redHerringId,
      startingInfo,
      reminders: state.reminders.filter((r) => r.playerId !== playerId),
    },
    seats,
  );
}

function insertAt<T>(list: readonly T[], index: number, item: T): T[] {
  const i = Math.max(0, Math.min(index, list.length));
  return [...list.slice(0, i), item, ...list.slice(i)];
}

function requirePlayer(state: GameState, event: GameEvent, playerId: PlayerId): PlayerState {
  const player = state.players[playerId];
  if (!player) throw new InvalidEventError(event, `unknown player ${playerId}`);
  return player;
}

function updatePlayer(
  state: GameState,
  event: GameEvent & { playerId: PlayerId },
  update: (player: PlayerState) => PlayerState,
): GameState {
  const player = requirePlayer(state, event, event.playerId);
  return { ...state, players: { ...state.players, [player.id]: update(player) } };
}

function assertNever(value: never): never {
  throw new Error(`Unhandled event: ${JSON.stringify(value)}`);
}
