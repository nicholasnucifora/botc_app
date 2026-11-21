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
 * The bags a Storyteller gets to see: only their own, since seeing what's in anyone else's would
 * spoil a game they might play in. Anything showing what's in a bag goes through this.
 */
export function bagsOf(
  bags: readonly PreparedBag[] | null,
  storytellerId: string | null | undefined,
): PreparedBag[] {
  return storytellerId ? (bags ?? []).filter((b) => b.preparedBy === storytellerId) : [];
}

/**
 * Who has bags ready for a script: for each number of players, each person's id and how many
 * they've made. It's so people can spread the work out, and it never says what's in them. A bag
 * in a game isn't ready for another one.
 */
export function bagMakers(
  bags: readonly PreparedBag[] | null,
  scriptId: string,
): Map<number, Map<string, number>> {
  const sizes = new Map<number, Map<string, number>>();
  for (const { scriptId: script, usedBy, preparedBy, playerCount } of bags ?? []) {
    if (script !== scriptId || usedBy !== null || preparedBy === null) continue;
    const makers = sizes.get(playerCount) ?? new Map<string, number>();
    makers.set(preparedBy, (makers.get(preparedBy) ?? 0) + 1);
    sizes.set(playerCount, makers);
  }
  return sizes;
}

/**
 * Bags prepared ahead of time, kept on the device. Using one in a game marks it; once that
 * game is over it's removed (see `settle`).
 */
interface PreparedBagsStore {
  /** Null until loaded. Newest first. */
  bags: PreparedBag[] | null;
  error: string | null;
  load: () => Promise<void>;
  /** Saves a new bag for this Storyteller, or changes an existing one (by id), which stays theirs. */
  save: (scriptId: string, contents: PreparedBagContents, preparedBy: string, id?: string) => void;
  remove: (id: string) => void;
  /** Someone's come off the friends list: nobody could reach their bags any more. */
  removeAllBy: (storytellerId: string) => void;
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
    save: (scriptId, contents, preparedBy, id) => {
      const existing = id ? get().bags?.find((b) => b.id === id) : undefined;
      write({
        id: existing?.id ?? newId(),
        scriptId,
        playerCount: contents.playerCount,
        characterIds: [...contents.characterIds],
        drunkBelieves: contents.drunkBelieves,
        storytellerCharacters: [...contents.storytellerCharacters],
        bluffs: [...contents.bluffs],
        createdAt: existing?.createdAt ?? new Date().toISOString(),
        usedBy: null,
        preparedBy: existing?.preparedBy ?? preparedBy,
      });
    },
    remove: drop,
    removeAllBy: (storytellerId) => {
      for (const bag of bagsOf(get().bags, storytellerId)) drop(bag.id);
    },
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
