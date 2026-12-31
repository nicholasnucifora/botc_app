import { useSyncExternalStore } from 'react';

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
export function useRedesign() {
  return useSyncExternalStore(
    subscribe,
    () => enabled,
    () => false,
  );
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
