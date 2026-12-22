import { useEffect } from 'react';
import { create } from 'zustand';
import type { GameEvent } from '../engine/model/events';
import type { GameState } from '../engine/model/state';
import { useFriends } from './friends';
import { useGameStore } from './gameStore';
import { currentHostId, LOCAL_HOST, meKey, settingsKey, storytellerKey } from './hostSession';
import { store, type Friend } from './persistence/db';
import { usePreparedBags } from './preparedBags';
import { useSettings } from './settings';

function readKey(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

const readSaved = (hostId: string | null) => readKey(storytellerKey(hostId));

function save(hostId: string | null, id: string): void {
  try {
    localStorage.setItem(storytellerKey(hostId), id);
  } catch {
    // Storage unavailable: the choice lasts until the app closes.
  }
}

/**
 * The Storyteller this phone had before who's storytelling was shared (see `useStoryteller`),
 * which carries on until someone signs up.
 */
export const useStorytellerChoice = create<{ id: string | null }>(() => ({
  id: readSaved(currentHostId()) || null,
}));

/**
 * Who's storytelling the next game, shared with the group so everyone can see, or null: nobody
 * has signed up yet. Loads the friends list if it isn't loaded yet.
 */
export function useStoryteller(): Friend | null {
  const friends = useFriends((s) => s.friends);
  const load = useFriends((s) => s.load);
  const shared = useSettings((s) => s.storyteller);
  const onThisPhone = useStorytellerChoice((s) => s.id);
  useEffect(() => {
    if (friends === null) void load();
  }, [friends, load]);
  // Before it was shared, each phone had its own: that carries on until someone chooses.
  const id = shared === undefined ? onThisPhone : shared;
  return friends?.find((f) => f.id === id) ?? null;
}

/**
 * Who's storytelling this game: whoever it's noted for, from when it was made. Never just whoever's
 * signed up for the `next` one, which someone can do on their own phone while this game is still
 * being set up. (Games from before it was noted go by who's signed up.)
 */
export function storytellerOf(
  { storyteller }: Pick<GameState, 'storyteller'>,
  friends: readonly Friend[] | null,
  next: Friend | null,
): Friend | null {
  if (!storyteller) return next;
  return friends?.find((f) => f.id === storyteller.rosterId) ?? null;
}

export function useGameStoryteller(state: GameState): Friend | null {
  const friends = useFriends((s) => s.friends);
  return storytellerOf(state, friends, useStoryteller());
}

/**
 * Who last said they were making bags on this phone: only to point them out in the list next time.
 * It's kept on this device, never backed up, and has nothing to do with who's storytelling, so
 * several people can make bags at once, on their own phones, even while someone's hosting.
 */
export const useMeChoice = create<{
  id: string | null;
  choose: (id: string) => void;
}>((set) => ({
  id: readKey(meKey(currentHostId())),
  choose: (id) => {
    try {
      localStorage.setItem(meKey(currentHostId()), id);
    } catch {
      // Storage unavailable: they're just not pointed out next time.
    }
    set({ id });
  },
}));

/**
 * Signs someone up to storytell the next game, or nobody (null). Everyone sees it. If this phone
 * is in the middle of setting a game up, that one's theirs too.
 */
export function chooseStoryteller(id: string | null): void {
  useSettings.getState().setStoryteller(id);
  const { state, dispatch } = useGameStore.getState();
  if (state?.phase.kind !== 'setup') return;
  dispatch(
    ...storytellerEvents(
      state,
      useFriends.getState().friends?.find((f) => f.id === id),
    ),
  );
}

export function useStorytellerName(): string {
  return useStoryteller()?.name ?? '';
}

/** Notes in a game who's storytelling it, if that's changed (or wasn't noted yet). */
export function storytellerEvents(
  state: GameState | null,
  storyteller: Friend | null | undefined,
): GameEvent[] {
  if (!storyteller) return [];
  const noted = state?.storyteller;
  if (noted?.rosterId === storyteller.id && noted.name === storyteller.name) return [];
  return [{ type: 'StorytellerSet', rosterId: storyteller.id, name: storyteller.name }];
}

export function gameStorytellerNames(state: GameState | null | undefined): string {
  return [state?.storyteller?.name, state?.knaves?.second.name].filter(Boolean).join(' & ');
}

/**
 * The Storyteller's name in a game's circle: whoever it's noted for. Older games didn't note it: a
 * game still going shows whoever's storytelling now, and a finished one just says "Storyteller".
 */
export function useGameStorytellerName(state: GameState): string {
  const current = useStorytellerName();
  if (state.storyteller) return gameStorytellerNames(state);
  return state.result ? '' : current;
}

/**
 * Who gets a seat in a new game. The Storyteller doesn't, and which column they were in stays as
 * it was (it's shared with other devices), ready for when someone else is storytelling.
 */
export function playingTonight(
  friends: readonly Friend[],
  storytellerId: string | null | undefined,
): Friend[] {
  return friends.filter((f) => f.active && f.id !== storytellerId);
}

/**
 * Before the Storyteller was someone on the list, their name was typed in. The first time a device
 * opens a host, whoever that was carries on as the Storyteller there, with their prepared bags.
 */
export async function adoptTypedStoryteller(): Promise<void> {
  const hostId = currentHostId();
  if (hostId === null || readSaved(hostId) !== null) return;
  const id = await store.adoptStoryteller(await typedName(hostId));
  // Only ever once: if they're taken off the list later, they shouldn't come back.
  save(hostId, id ?? '');
  if (id) {
    useStorytellerChoice.setState({ id });
    await Promise.all([useFriends.getState().load(), usePreparedBags.getState().load()]);
  }
}

function savedSettings(hostId: string): { storytellerName?: unknown } | null {
  try {
    return JSON.parse(localStorage.getItem(settingsKey(hostId)) ?? 'null') as {
      storytellerName?: unknown;
    } | null;
  } catch {
    return null;
  }
}

async function typedName(hostId: string): Promise<string> {
  const typed = savedSettings(hostId)?.storytellerName;
  if (typeof typed === 'string') return typed;
  // "Nick" was the default before hosts, for a phone that was already in use.
  if (hostId !== LOCAL_HOST) return '';
  const { games, friends, bags } = await store.counts();
  return games + friends + bags > 0 ? 'Nick' : '';
}
