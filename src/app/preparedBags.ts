import { create } from 'zustand';
import { getCharacter } from '../data/characters';
import {
  preparedBagStatus,
  sameCharacters,
  type PreparedBagContents,
} from '../engine/setup/preparedBags';
import type { GameState } from '../engine/model/state';
import { MIN_PLAYERS } from '../engine/setup/counts';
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

/** How many bags are ready for a script, whoever made them. */
export function bagsReady(bags: readonly PreparedBag[] | null, scriptId: string): number {
  let ready = 0;
  for (const makers of bagMakers(bags, scriptId).values())
    for (const n of makers.values()) ready += n;
  return ready;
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

/** Travellers are on top of the players, up to this many. */
const MAX_TRAVELLERS = 5;

/**
 * The bags a game being set up could use, besides the one it's `using` already: the Storyteller's
 * own (which they can see inside), and other people's (which they can't until it's in the game).
 * `smaller` is the fewer players there are bags for: bags are for everyone but the Travellers, so
 * choosing a Traveller would bring those into reach.
 */
export function bagsToOffer(
  bags: readonly PreparedBag[] | null,
  storytellerId: string | null | undefined,
  game: { scriptId: string; playerCount: number; gameId: string; using?: string | undefined },
): {
  own: PreparedBag[];
  others: Array<{ preparedBy: string; bags: PreparedBag[] }>;
  smaller: number[];
} {
  const { scriptId, playerCount, gameId, using } = game;
  const free = (bags ?? []).filter(
    (b) =>
      b.scriptId === scriptId &&
      b.preparedBy !== null &&
      b.id !== using &&
      (b.usedBy === null || b.usedBy === gameId),
  );
  const fewest = Math.max(MIN_PLAYERS, playerCount - MAX_TRAVELLERS);
  return {
    own: bagsOf(free, storytellerId).filter((b) => b.playerCount === playerCount),
    others: othersBags(free, storytellerId, { scriptId, playerCount, gameId }),
    smaller: [...new Set(free.map((b) => b.playerCount))]
      .filter((n) => n < playerCount && n >= fewest)
      .sort((a, b) => a - b),
  };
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
 * Bags prepared ahead of time, kept on the device and shared with the group's other phones, where
 * people can be making bags and running games at the same time. Picking one for a game doesn't use
 * it up: starting that game does (`startedWith`), and it's removed once that game is over (see
 * `settle`).
 */
interface PreparedBagsStore {
  /** Null until loaded. Newest first. */
  bags: PreparedBag[] | null;
  error: string | null;
  load: () => Promise<void>;
  /**
   * Saves a new bag for whoever made it, or changes an existing one (by id), which stays theirs.
   * If a game has started with it in the meantime (on another phone), the changes are a new bag.
   */
  save: (
    scriptId: string | import('../data/scripts/custom').CustomScript,
    contents: PreparedBagContents,
    preparedBy: string,
    id?: string,
  ) => void;
  remove: (id: string) => void;
  /** Someone's come off the friends list: nobody could reach their bags any more. */
  removeAllBy: (storytellerId: string) => void;
  /** This bag is going into this game. */
  use: (id: string, gameId: string) => void;
  /** This game has started: the prepared bag it was set up from is used up. */
  startedWith: (state: GameState) => void;
  /**
   * Tidies up after the games run on this phone: bags whose game is over are removed; bags whose
   * game switched to other characters are free again. Any other game is left to the phone running
   * it: this one might not have it yet, or not as it is now.
   */
  settle: (games: ReadonlyArray<{ id: string; state: GameState | null }>) => void;
  /** This game has been deleted: if it was using a bag, the bag is free again. */
  release: (gameId: string) => Promise<void>;
  /** This game is over and has gone to another host: if it was using a bag, that's used up. */
  movedOn: (gameId: string) => Promise<void>;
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
      const existing = id ? get().bags?.find((b) => b.id === id && b.usedBy === null) : undefined;
      write({
        id: existing?.id ?? newId(),
        scriptId: typeof scriptId === 'string' ? scriptId : scriptId.id,
        ...(typeof scriptId !== 'string' && { customScript: scriptId }),
        playerCount: contents.playerCount,
        ...(contents.stormCatcher && { stormCatcher: contents.stormCatcher }),
        ...(contents.bootlegger && { bootlegger: contents.bootlegger }),
        characterIds: [...contents.characterIds],
        ...(contents.outsiderChoices && { outsiderChoices: contents.outsiderChoices }),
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
        const game = games.find((g) => g.id === bag.usedBy);
        if (!game) continue;
        const { state } = game;
        const status = preparedBagStatus(
          bag,
          state?.bag
            ? {
                characterIds: state.bag.characterIds.filter(
                  (id) => getCharacter(id).team !== 'traveller',
                ),
                finished: state.result !== null,
              }
            : undefined,
        );
        if (status === 'used-up') drop(bag.id);
        else if (status === 'free') write({ ...bag, usedBy: null });
      }
    },
    release: async (gameId) => {
      if (get().bags === null) await get().load();
      for (const bag of get().bags ?? []) {
        if (bag.usedBy === gameId) write({ ...bag, usedBy: null });
      }
    },
    movedOn: async (gameId) => {
      if (get().bags === null) await get().load();
      for (const bag of get().bags ?? []) {
        if (bag.usedBy === gameId) drop(bag.id);
      }
    },
  };
});
