import { afterEach, expect, it, vi } from 'vitest';
import { playerHighlight } from './playerHighlight';

afterEach(() => {
  vi.unstubAllGlobals();
});

it('remembers a guest by roster entry on just this browser and at just this location', () => {
  const saved = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, id: string) => saved.set(key, id),
    removeItem: (key: string) => saved.delete(key),
  });
  const guest = () => playerHighlight('river', true).getState();
  guest().choose('ivy');
  expect(guest().id).toBe('ivy');
  expect(playerHighlight('hill', true).getState().id).toBeNull();
  for (const excluded of [playerHighlight('river', false), playerHighlight(null, true)]) {
    expect(excluded.getState().id).toBeNull();
    excluded.getState().choose('sam');
    expect(excluded.getState().id).toBeNull();
  }
  expect(guest().id).toBe('ivy');
  expect([...saved.values()]).toEqual(['ivy']);
  guest().choose('zoe');
  expect(guest().id).toBe('zoe');
  guest().choose(null);
  expect(guest().id).toBeNull();
  expect(saved.size).toBe(0);
});

it('still allows a temporary highlight when local preferences are blocked', () => {
  vi.stubGlobal('localStorage', undefined);
  const guest = playerHighlight('river', true);
  guest.getState().choose('ivy');
  expect(guest.getState().id).toBe('ivy');
  expect(playerHighlight('river', true).getState().id).toBeNull();
});
