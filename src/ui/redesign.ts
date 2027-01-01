import { createContext, useContext, useSyncExternalStore } from 'react';

// A device preference. No game events, host settings, or preview controls depend on it.
const key = 'grim-hour-redesign';
function read() {
  try {
    return localStorage.getItem(key) === 'on';
  } catch {
    return false;
  }
}
let enabled = read();
const listeners = new Set<() => void>();
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
/** Preview compares two isolated handoffs without touching the device preference. */
export const DesignOverride = createContext<boolean | null>(null);

export function useRedesign() {
  const override = useContext(DesignOverride);
  const selected = useSyncExternalStore(
    subscribe,
    () => enabled,
    () => false,
  );
  return override ?? selected;
}
export function toggleRedesign() {
  enabled = !enabled;
  try {
    localStorage.setItem(key, enabled ? 'on' : 'off');
  } catch {
    /* Usable for this session even without storage. */
  }
  for (const fn of listeners) fn();
}
