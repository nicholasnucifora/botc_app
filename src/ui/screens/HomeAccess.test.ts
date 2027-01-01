import 'fake-indexeddb/auto';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { UnlockView } from './HostPicker';
import { Home } from './Home';

vi.mock('../redesign', () => ({ useRedesign: () => true, toggleRedesign: vi.fn() }));
vi.mock('../../app/hosts', async (original) => ({
  ...(await original<typeof import('../../app/hosts')>()),
  currentHost: () => ({ id: 'river', name: 'River House', key: '', hint: '', viewOnly: true }),
}));
vi.mock('../../app/hostSession', async (original) => ({
  ...(await original<typeof import('../../app/hostSession')>()),
  viewingOnly: () => true,
  currentHostId: () => 'river',
}));

it('offers joining as a player before asking anyone to sign in', () => {
  const html = renderToStaticMarkup(
    createElement(UnlockView, {
      host: { id: 'river', name: 'River House', hint: 'Name of the dog?' },
      onBack: () => undefined,
      onUnlocked: () => undefined,
    }),
  );
  expect(html).toMatch(/Join as a player.*Sign in as Storyteller/);
  expect(html).not.toContain('type="password"');
  expect(html).not.toContain('Name of the dog?');
});

it('uses the same card layout on player Home without offering hosting controls', () => {
  const html = renderToStaticMarkup(createElement(Home));
  expect(html).toContain('data-design="Rose"');
  expect(html).toContain('columns spotlight');
  expect(html).toContain('Log out');
  expect(html).not.toMatch(
    /password|Storyteller sign|Sign in|Prepare bag|Host game|Settings|Resume game/i,
  );
});
