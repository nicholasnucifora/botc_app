import { create } from 'zustand';
import { getCharacter } from '../data/characters';
import { preparedBagStatus, type PreparedBagContents } from '../engine/setup/preparedBags';
import type { GameState } from '../engine/model/state';
import { newId } from './ids';
import {
  deletePreparedBag,
  listPreparedBags,
  putPreparedBag,
  type PreparedBag,
} from './persistence/db';

/**
 * Bags prepared ahead of time, kept on the device. Using one in a game marks it; once that
 * game is over it's removed (see `settle`).
 */
interface PreparedBagsStore {
  /** Null until loaded. Newest first. */
  bags: PreparedBag[] | null;
  error: string | null;
  load: () => Promise<void>;
  /** Saves a new bag, or changes an existing one (by id). */
  save: (scriptId: string, contents: PreparedBagContents, id?: string) => void;
  remove: (id: string) => void;
  /** This bag is going into this game. */
  use: (id: string, gameId: string) => void;
  /**
   * Tidies up after games: bags whose game is over are removed; bags whose game was deleted or
   * switched to other characters are free again.
   */
  settle: (games: ReadonlyArray<{ id: string; state: GameState | null }>) => void;
}

const newestFirst = (a: PreparedBag, b: PreparedBag) => b.createdAt.localeCompare(a.createdAt);

export const usePreparedBags = create<PreparedBagsStore>((set, get) => {
  const fail = (err: unknown) => set({ error: (err as Error).message });
  const write = (bag: PreparedBag) => {
    set({ bags: [...(get().bags ?? []).filter((b) => b.id !== bag.id), bag].sort(newestFirst) });
    putPreparedBag(bag).catch(fail);
  };
  const drop = (id: string) => {
    set({ bags: (get().bags ?? []).filter((b) => b.id !== id) });
    deletePreparedBag(id).catch(fail);
  };

  return {
    bags: null,
    error: null,
    load: async () => {
      try {
        set({ bags: (await listPreparedBags()).sort(newestFirst) });
      } catch (err) {
        set({ bags: [] });
        fail(err);
      }
    },
    save: (scriptId, contents, id) => {
      const existing = id ? get().bags?.find((b) => b.id === id) : undefined;
      write({
        id: existing?.id ?? newId(),
        scriptId,
        playerCount: contents.playerCount,
        characterIds: [...contents.characterIds],
        drunkBelieves: contents.drunkBelieves,
        createdAt: existing?.createdAt ?? new Date().toISOString(),
        usedBy: null,
      });
    },
    remove: drop,
    use: (id, gameId) => {
      // Only one prepared bag per game: any other one it was using is free again.
      for (const bag of get().bags ?? []) {
        if (bag.usedBy === gameId && bag.id !== id) write({ ...bag, usedBy: null });
      }
      const bag = get().bags?.find((b) => b.id === id);
      if (bag) write({ ...bag, usedBy: gameId });
    },
    settle: (games) => {
      for (const bag of get().bags ?? []) {
        if (!bag.usedBy) continue;
        const game = games.find((g) => g.id === bag.usedBy)?.state;
        const status = preparedBagStatus(
          bag,
          game?.bag
            ? {
                characterIds: game.bag.characterIds.filter(
                  (id) => getCharacter(id).team !== 'traveller',
                ),
                finished: game.result !== null,
              }
            : undefined,
        );
        if (status === 'used-up') drop(bag.id);
        else if (status === 'free') write({ ...bag, usedBy: null });
      }
    },
  };
});
