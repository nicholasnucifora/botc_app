import { create } from 'zustand';
import type { GameEvent, MvpChoice } from '../engine/model/events';
import type { GameState } from '../engine/model/state';
import { applyEvent, replay } from '../engine/reducer';
import { appendAction, canUndo, newGame, undoLastAction } from './gameLog';
import { markOpened } from './gameVisits';
import { newId } from './ids';
import { viewingOnly } from './hostSession';
import {
  deleteGame,
  getGame,
  updateGame,
  requestPersistentStorage,
  store,
  type Friend,
} from './persistence/db';
import type { SavedGame } from './persistence/saveFormat';
import { usePreparedBags } from './preparedBags';

/**
 * The open game: its event log (the source of truth) and the state derived from it. Every
 * change is saved to the device straight away.
 */
interface GameStore {
  game: SavedGame | null;
  state: GameState | null;
  /** Shown to the Storyteller if saving fails, so they never lose a game silently. */
  saveError: string | null;
  /** Creates and opens a new game (with any setup events, e.g. its seats). Returns its id. */
  create: (
    scriptId: string | import('../data/scripts/custom').CustomScript,
    initial?: GameEvent[],
    checkStart?: (id: string) => Promise<boolean>,
  ) => Promise<string | null>;
  /**
   * Opens a saved game: 'missing' if it isn't on this device, 'unreadable' if it can't be read
   * here (almost always saved by a newer version of the app on another phone).
   */
  open: (id: string) => Promise<OpenResult>;
  close: () => void;
  /** Reads the open game again: another device changed it. */
  reload: () => Promise<void>;
  /** Records one Storyteller action, made of one or more events. Undo reverts it as a whole. */
  dispatch: (...events: GameEvent[]) => void;
  undo: () => void;
}

const stateOf = (game: SavedGame) => replay(game.events.map((e) => e.event));

export type OpenResult = 'opened' | 'missing' | 'unreadable';

export const useGameStore = create<GameStore>((set, get) => ({
  game: null,
  state: null,
  saveError: null,

  create: async (scriptId, initial = [], checkStart) => {
    const game = newGame(newId(), scriptId, new Date().toISOString(), initial);
    const state = stateOf(game);
    await saveQueue;
    if (!(await store.startGame(game))) return null;
    if (checkStart && !(await checkStart(game.id))) return null;
    set({ game, state, saveError: null });
    markOpened(game.id);
    void requestPersistentStorage();
    return game.id;
  },

  open: async (id) => {
    if (get().game?.id === id) {
      markOpened(id);
      return 'opened';
    }
    let game: SavedGame | undefined;
    try {
      game = await getGame(id);
      if (game) set({ game, state: stateOf(game), saveError: null });
    } catch {
      return 'unreadable';
    }
    if (game) markOpened(id);
    return game ? 'opened' : 'missing';
  },

  close: () => set({ game: null, state: null, saveError: null }),

  reload: async () => {
    const id = get().game?.id;
    if (!id) return;
    const game = await getGame(id);
    if (get().game?.id !== id) return;
    if (game) set({ game, state: stateOf(game) });
    else get().close();
  },

  dispatch: (...events) => {
    const { game, state } = get();
    if (!game || !state || events.length === 0) return;
    // Apply first: if an event is invalid this throws and nothing is recorded.
    let next = state;
    for (const event of events) next = applyEvent(next, event);
    const updated = appendAction(game, events, new Date().toISOString());
    set({ game: updated, state: next });
    save(updated);
  },

  undo: () => {
    const { game } = get();
    if (!game || !canUndo(game)) return;
    const updated = undoLastAction(game, new Date().toISOString());
    set({ game: updated, state: stateOf(updated) });
    save(updated);
  },
}));

/** A review can cover Game over, Stats, or Previous games. Only use the active
 * game's undo queue if this is the very same game. */
export async function saveReviewedMvp(reviewed: SavedGame, choice: MvpChoice): Promise<SavedGame> {
  if (viewingOnly()) throw new Error('Only the Storyteller can choose an MVP.');
  const active = useGameStore.getState();
  if (active.game?.id !== reviewed.id) return store.setPastMvp(reviewed, choice);
  if (active.game !== reviewed) throw new Error('This game changed. Please check the result.');
  active.dispatch(choice);
  const updated = useGameStore.getState().game!;
  await saveQueue;
  const error = useGameStore.getState().saveError;
  if (error) throw new Error(error);
  return updated;
}

/** A review may be open directly from Game over, while its final save is still queued. */
export async function saveReviewedStoryteller(reviewed: SavedGame, choice: Friend | string) {
  if (useGameStore.getState().game?.id === reviewed.id) await saveQueue;
  const updated = await store.setPastStoryteller(reviewed, choice);
  if (useGameStore.getState().game === reviewed)
    useGameStore.setState({ game: updated, state: stateOf(updated) });
  return updated;
}

/** Deletes a game for good. If it was using a prepared bag, that can be used again. */
export async function deleteSavedGame(id: string): Promise<void> {
  await saveQueue;
  await deleteGame(id);
  await usePreparedBags.getState().release(id);
  if (useGameStore.getState().game?.id === id) useGameStore.getState().close();
}

export function useCanUndo(): boolean {
  return useGameStore((s) => (s.game ? canUndo(s.game) : false));
}

// Saves run one at a time, in order, so an older write can never land after a newer one.
let saveQueue: Promise<void> = Promise.resolve();
function save(game: SavedGame): void {
  saveQueue = saveQueue
    .then(() => updateGame(game))
    .then(
      () => {
        if (useGameStore.getState().saveError) useGameStore.setState({ saveError: null });
      },
      (err: unknown) => useGameStore.setState({ saveError: (err as Error).message }),
    );
}
