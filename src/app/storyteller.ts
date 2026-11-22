import { useEffect } from 'react';
import { create } from 'zustand';
import type { GameEvent } from '../engine/model/events';
import type { GameState } from '../engine/model/state';
import { useFriends } from './friends';
import { currentHostId, LOCAL_HOST, settingsKey, storytellerKey } from './hostSession';
import { store, type Friend } from './persistence/db';
import { usePreparedBags } from './preparedBags';

/**
 * Who's storytelling: someone on the friends list. It's kept on this device, not backed up with
 * the list, so someone choosing themselves on their own phone, to prepare a bag at home, doesn't
 * change who's storytelling on anyone else's.
 */
interface StorytellerChoice {
  id: string | null;
  choose: (id: string) => void;
}

function readSaved(hostId: string | null): string | null {
  try {
    return localStorage.getItem(storytellerKey(hostId));
  } catch {
    return null;
  }
}

function save(hostId: string | null, id: string): void {
  try {
    localStorage.setItem(storytellerKey(hostId), id);
  } catch {
    // Storage unavailable: the choice lasts until the app closes.
  }
}

export const useStorytellerChoice = create<StorytellerChoice>((set) => ({
  id: readSaved(currentHostId()) || null,
  choose: (id) => {
    save(currentHostId(), id);
    set({ id });
  },
}));

/** Who's storytelling on this device, if anyone. Loads the friends list if it isn't loaded yet. */
export function useStoryteller(): Friend | null {
  const friends = useFriends((s) => s.friends);
  const load = useFriends((s) => s.load);
  const id = useStorytellerChoice((s) => s.id);
  useEffect(() => {
    if (friends === null) void load();
  }, [friends, load]);
  return friends?.find((f) => f.id === id) ?? null;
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

/**
 * The Storyteller's name in a game's circle: whoever ran it, as noted when it started. While it's
 * being set up, whoever's storytelling on this phone. Older games didn't note it: a game still
 * going shows whoever's storytelling now, and a finished one just says "Storyteller".
 */
export function useGameStorytellerName(state: GameState): string {
  const current = useStorytellerName();
  if (state.phase.kind === 'setup') return current;
  if (state.storyteller) return state.storyteller.name;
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
