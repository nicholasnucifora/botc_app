import { create } from 'zustand';
import { currentHostId, viewingOnly } from './hostSession';

// A guest's local bookmark. Never use it to authenticate, edit attendance, or open a bag.
export function playerHighlight(host: string | null, guest: boolean) {
  const key = guest && host ? 'grim-hour.player.' + host : null;
  let initial: string | null = null;
  if (key) {
    try {
      initial = localStorage.getItem(key);
    } catch {
      /* Session only. */
    }
  }
  return create<{ id: string | null; choose: (id: string | null) => void }>((set) => ({
    id: initial,
    choose: (id) => {
      if (!key) return;
      set({ id });
      try {
        if (id) localStorage.setItem(key, id);
        else localStorage.removeItem(key);
      } catch {
        /* Session only. */
      }
    },
  }));
}
export const usePlayerHighlight = playerHighlight(currentHostId(), viewingOnly());
