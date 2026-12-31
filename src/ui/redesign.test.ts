import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it('starts in classic and remembers the choice across reloads without changing game data', async () => {
  const data = new Map([
    ['botc.nightRunner', 'pending'],
    ['botc.navigation', 'game'],
  ]);
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  });
  const { toggleRedesign } = await import('./redesign');
  toggleRedesign();
  expect(data.get('grim-hour-redesign')).toBe('on');
  vi.resetModules();
  const again = await import('./redesign');
  again.toggleRedesign();
  expect(Object.fromEntries(data)).toEqual({
    'botc.nightRunner': 'pending',
    'botc.navigation': 'game',
    'grim-hour-redesign': 'off',
  });
});

it('allows switching on a phone that refuses preference storage', async () => {
  const blocked = () => {
    throw new Error('storage unavailable');
  };
  vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked });
  const { toggleRedesign } = await import('./redesign');
  expect(() => {
    toggleRedesign();
    toggleRedesign();
  }).not.toThrow();
});
