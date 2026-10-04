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
  add: (name: string) => Friend;
  rename: (id: string, name: string) => void;
  setActive: (id: string, active: boolean) => void;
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
    add: (name) => {
      const friend: Friend = { id: newId(), name, active: true, addedAt: new Date().toISOString() };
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
    remove: (id) => {
      set({ friends: (get().friends ?? []).filter((f) => f.id !== id) });
      deleteFriend(id).catch((err: unknown) => set({ error: (err as Error).message }));
    },
  };
});
