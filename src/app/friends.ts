import { createContext, useContext, useEffect, useMemo } from 'react';
import { create } from 'zustand';
import { newId } from './ids';
import { deleteFriend, listFriends, putFriend, type Friend } from './persistence/db';

/**
 * The friends list: everyone the Storyteller plays with, and who's playing tonight. Kept on
 * the device, separate from games, and shared by every game.
 */
interface FriendsStore {
  /** Null until loaded. Sorted by name. */
  friends: Friend[] | null;
  error: string | null;
  load: () => Promise<void>;
  /** Adds someone, playing tonight unless told otherwise. */
  add: (name: string, active?: boolean) => Friend;
  rename: (id: string, name: string) => void;
  setActive: (id: string, active: boolean) => void;
  /** A new photo (a data URL), or null to remove it. */
  setPhoto: (id: string, photo: string | null) => void;
  remove: (id: string) => void;
}

const byName = (a: Friend, b: Friend) => a.name.localeCompare(b.name);

export const useFriends = create<FriendsStore>((set, get) => {
  const write = (friend: Friend) => {
    set({
      friends: [...(get().friends ?? []).filter((f) => f.id !== friend.id), friend].sort(byName),
    });
    putFriend(friend).catch((err: unknown) => set({ error: (err as Error).message }));
  };

  return {
    friends: null,
    error: null,
    load: async () => {
      try {
        set({ friends: (await listFriends()).sort(byName) });
      } catch (err) {
        set({ friends: [], error: (err as Error).message });
      }
    },
    add: (name, active = true) => {
      const friend: Friend = { id: newId(), name, active, addedAt: new Date().toISOString() };
      write(friend);
      return friend;
    },
    rename: (id, name) => {
      const friend = get().friends?.find((f) => f.id === id);
      if (friend) write({ ...friend, name });
    },
    setActive: (id, active) => {
      const friend = get().friends?.find((f) => f.id === id);
      if (friend) write({ ...friend, active });
    },
    setPhoto: (id, photo) => {
      const friend = get().friends?.find((f) => f.id === id);
      if (!friend) return;
      const next: Friend = { ...friend };
      if (photo) next.photo = photo;
      else delete next.photo;
      write(next);
    },
    remove: (id) => {
      set({ friends: (get().friends ?? []).filter((f) => f.id !== id) });
      deleteFriend(id).catch((err: unknown) => set({ error: (err as Error).message }));
    },
  };
});

/** Sample tables supply their own people. Never load the location's roster in a sample. */
export const RosterOverride = createContext<readonly Friend[] | null>(null);

export function useRoster() {
  const sample = useContext(RosterOverride);
  const friends = useFriends((s) => sample ?? s.friends);
  const load = useFriends((s) => s.load);
  useEffect(() => {
    if (friends === null) void load();
  }, [friends, load]);
  return friends;
}

/**
 * Photos of a game's players, by player id (from the friends list they were seated from).
 * Loads the friends list if it isn't loaded yet.
 */
export function usePlayerPhotos(
  players: ReadonlyArray<{ id: string; rosterId: string | null }>,
): Record<string, string> {
  const friends = useRoster();
  return useMemo(() => {
    const photos: Record<string, string> = {};
    for (const player of players) {
      const photo = friends?.find((f) => f.id === player.rosterId)?.photo;
      if (photo) photos[player.id] = photo;
    }
    return photos;
  }, [friends, players]);
}
