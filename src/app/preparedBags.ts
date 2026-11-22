import { create } from 'zustand';
import { getCharacter } from '../data/characters';
import {
  preparedBagStatus,
  sameCharacters,
  type PreparedBagContents,
} from '../engine/setup/preparedBags';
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
 * spoil a game they might play in. Anything showing what's in a bag goes through this. (Someone
 * else's can still be used, without a look inside first: see `othersBags`.)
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
 * Bags other people made for this script and number of players, by who made them, oldest first.
 * Another Storyteller can use one without seeing inside first (they see it once it's in their
 * game), so these never say what's in them.
 */
export function othersBags(
  bags: readonly PreparedBag[] | null,
  storytellerId: string | null | undefined,
  { scriptId, playerCount, gameId }: { scriptId: string; playerCount: number; gameId: string },
): Array<{ preparedBy: string; bags: PreparedBag[] }> {
  const makers = new Map<string, PreparedBag[]>();
  for (const bag of bags ?? []) {
    const { preparedBy } = bag;
    if (preparedBy === null || preparedBy === storytellerId) continue;
    if (bag.scriptId !== scriptId || bag.playerCount !== playerCount) continue;
    if (bag.usedBy !== null && bag.usedBy !== gameId) continue;
    makers.set(preparedBy, [...(makers.get(preparedBy) ?? []), bag]);
  }
  return [...makers].map(([preparedBy, theirs]) => ({
    preparedBy,
    bags: theirs.sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  }));
}

/**
 * The prepared bag this game's characters came from, while they still are its characters (or
 * the one already in use by it, for games set up before picking a bag stopped using it up).
 */
export function bagForGame(
  bags: readonly PreparedBag[] | null,
  state: GameState,
): PreparedBag | undefined {
  const inPlay = (state.bag?.characterIds ?? []).filter(
    (id) => getCharacter(id).team !== 'traveller',
  );
  return (bags ?? []).find(
    (b) =>
      (b.id === state.preparedBagId || b.usedBy === state.id) &&
      sameCharacters(b.characterIds, inPlay),
  );
}

/**
 * Bags prepared ahead of time, kept on the device. Picking one for a game doesn't use it up:
 * starting that game does (`startedWith`), and it's removed once that game is over (see
 * `settle`).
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
  /** This game has started: the prepared bag it was set up from is used up. */
  startedWith: (state: GameState) => void;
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
        redHerring: contents.redHerring,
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
    startedWith: (state) => {
      const bag = bagForGame(get().bags, state);
      if (bag && bag.usedBy !== state.id) get().use(bag.id, state.id);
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
