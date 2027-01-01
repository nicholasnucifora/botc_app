import { afterEach, expect, it, vi } from 'vitest';
import { currentHostId } from './hostSession';
import { readTheme, saveTheme, startAppearance, useTheme } from './appearance';

vi.mock('./hostSession', () => ({ currentHostId: vi.fn(() => null) }));
function browser(saved: Record<string, string> = {}) {
  const data = { ...saved };
  vi.stubGlobal(
    'localStorage',
    Object.assign(data, {
      getItem: (key: string) => data[key] ?? null,
      setItem: (key: string, value: string) => {
        data[key] = value;
      },
    }),
  );
  const dataset: { theme?: string } = {};
  vi.stubGlobal('document', { documentElement: { dataset }, querySelector: () => null });
  vi.stubGlobal('window', new EventTarget());
  return dataset;
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
  useTheme.setState({ theme: 'dark' });
});

it('uses one preference at the picker and in every location', () => {
  const screen = browser();
  startAppearance();
  expect(screen.theme).toBe('dark');
  saveTheme('light');
  vi.mocked(currentHostId).mockReturnValue('first');
  expect(readTheme()).toBe('light');
  vi.mocked(currentHostId).mockReturnValue('second');
  expect(readTheme()).toBe('light');
  saveTheme('dark');
  vi.mocked(currentHostId).mockReturnValue(null);
  expect(readTheme()).toBe('dark');
});

it('keeps the open location’s old choice if it differs from the welcome screen', () => {
  browser({ 'botc.appearance.welcome': 'dark', 'botc.appearance.first': 'light' });
  vi.mocked(currentHostId).mockReturnValue('first');
  expect(readTheme()).toBe('light');
  vi.mocked(currentHostId).mockReturnValue(null);
  expect(readTheme()).toBe('light');
  saveTheme('dark');
  vi.mocked(currentHostId).mockReturnValue('first');
  expect(readTheme()).toBe('dark');
});

it('can retain an existing light choice when upgrading at the picker', () => {
  browser({ 'botc.appearance.first': 'invalid', 'botc.appearance.second': 'light' });
  expect(readTheme()).toBe('light');
});

it('updates the selected button and page when another tab changes appearance', () => {
  const screen = browser();
  startAppearance();
  window.dispatchEvent(
    Object.assign(new Event('storage'), { key: 'botc.appearance', newValue: 'light' }),
  );
  expect(screen.theme).toBe('light');
  expect(useTheme.getState().theme).toBe('light');
});
