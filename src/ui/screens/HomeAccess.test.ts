import 'fake-indexeddb/auto';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { create } from 'zustand';
import * as friends from '../../app/friends';
import * as highlights from '../../app/playerHighlight';
import { PlayersScreen } from './PlayersScreen';
import { HostPicker, WelcomeSettings, UnlockView } from './HostPicker';
import { Home } from './Home';
import { About } from './About';
import { HomeResources } from '../components/HomeResources';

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
  expect(html).not.toContain('Storyteller’s guide');
  expect(html).toContain('aria-label="Layout"');
  expect(html).toContain('RSVP');
  expect(html).not.toContain('type="password"');
  expect(html).not.toContain('Name of the dog?');
});

it('offers immediate Storyteller entry only when the location explicitly opts in', () => {
  const html = renderToStaticMarkup(
    createElement(UnlockView, {
      host: { id: 'river', name: 'River House', hint: '', open: true },
      onBack: () => undefined,
      onUnlocked: () => undefined,
    }),
  );
  expect(html).toMatch(/Join as a player.*Join as Storyteller/);
  expect(html).not.toMatch(/Sign in as Storyteller|type="password"/);
});

it('uses the same card layout on player Home without offering hosting controls', () => {
  const html = renderToStaticMarkup(createElement(Home));
  expect(html).toContain('data-design="Rose"');
  expect(html).toContain('columns spotlight');
  expect(html).toContain('Log out');
  expect(html).not.toMatch(
    /password|Storyteller sign|Sign in|Storyteller’s guide|Prepare bag|Host game|Settings|Resume game/i,
  );
});
it('keeps the guide shortcut in the Storyteller footer only', () => {
  expect(renderToStaticMarkup(createElement(HomeResources, { role: 'storyteller' }))).toContain(
    'Storyteller’s guide',
  );
  expect(renderToStaticMarkup(createElement(About))).not.toContain('Storyteller’s guide');
});

it('uses Ledger with device appearance and no guide or presets before choosing a location', () => {
  const picker = renderToStaticMarkup(createElement(HostPicker));
  for (const label of [
    'New design',
    'Choose a location',
    'data-layout="Ledger"',
    'Settings',
    'Design preview',
  ])
    expect(picker).toContain(label);
  expect(picker).not.toMatch(/Storyteller’s guide|aria-label="Layout"/);
  const settings = renderToStaticMarkup(createElement(WelcomeSettings));
  expect(settings).toMatch(/Dark.*Light/);
  expect(settings).toContain('all locations');
  expect(settings).not.toMatch(/password|timers|log out/i);
});

it('marks only the chosen guest even when two people share a name, leaving attendance unchanged', () => {
  const roster = ['first', 'second'].map((id) => ({
    id,
    name: 'Sam',
    active: id === 'first',
    addedAt: '2026-10-22T17:00:00Z',
  }));
  const list = { ...friends.useFriends.getState(), friends: roster };
  const prefs = highlights.usePlayerHighlight.getState();
  vi.spyOn(friends, 'useFriends').mockImplementation(create(() => list));
  const mark = vi.spyOn(highlights, 'usePlayerHighlight').mockImplementation(create(() => prefs));
  try {
    expect(renderToStaticMarkup(createElement(PlayersScreen))).not.toContain('Choose your name');
    mark.mockImplementation(create(() => ({ ...prefs, id: 'second' })));
    const html = renderToStaticMarkup(createElement(PlayersScreen));
    expect(html.match(/data-me="true"/g)).toHaveLength(1);
    expect(html).toContain('Sam, you');
    expect(html).toContain('Press and hold');
    expect(html).not.toMatch(/rename|Remove from list|Everyone&#x27;s coming/);
    expect(html).toContain('data-layout="Table"');
    expect(html).not.toContain('aria-label="Layout"');
    expect(html.match(/hold to edit/g)).toHaveLength(2);
    expect(html).toContain('Sam, you, not coming');
    expect(html).toContain('Sam, coming');
    expect(roster.map((f) => f.active)).toEqual([true, false]);
  } finally {
    vi.restoreAllMocks();
  }
});
