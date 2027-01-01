import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import * as appUpdates from '../../app/appUpdates';
import { DesignSwitch } from './DesignSwitch';
import { CheckForUpdates, HomeTools } from './UpdateBanner';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it.each([
  ['cloud-hosts.botc-storyteller.pages.dev', 'Test'],
  ['abcd1234.botc-storyteller.pages.dev', 'Test'],
  ['botc-storyteller.pages.dev', 'Live'],
])('identifies the site being checked on %s', (hostname, label) => {
  vi.stubEnv('PROD', true);
  vi.stubGlobal('location', { hostname });
  const initial = appUpdates.useAppUpdate.getInitialState();
  const state = vi
    .spyOn(appUpdates, 'useAppUpdate')
    .mockReturnValue({ ...initial, phase: 'current' });
  const row = () => renderToStaticMarkup(createElement(CheckForUpdates));
  expect(row()).toContain(label + ' · App ');
  expect(row()).toContain('up to date');
  state.mockReturnValue({ ...initial, phase: 'ready', ready: 'next' });
  expect(row()).toContain('Update now');
  expect(row()).not.toContain('up to date');
});

it('opens the same site’s preview from Home without passing any game data', () => {
  vi.stubEnv('PROD', true);
  vi.stubGlobal('location', { hostname: 'cloud-hosts.botc-storyteller.pages.dev' });
  const html = renderToStaticMarkup(createElement(HomeTools));
  expect(html).toContain('Check for updates');
  expect(html).toContain(`href="${import.meta.env.BASE_URL}preview/"`);
  expect(html).toContain('Design preview');
  expect(html).not.toContain('target=');
  expect(renderToStaticMarkup(createElement(CheckForUpdates))).not.toContain('Design preview');
});

it('labels both positions on the design switch and explains which pages change', () => {
  const html = renderToStaticMarkup(createElement(DesignSwitch));
  expect(html).toContain('aria-label="New design"');
  expect(html).toContain('aria-checked="false"');
  expect(html).toContain('>Old<');
  expect(html).toContain('>New<');
  expect(html).toContain('Bag, Game setup, Handout, Day, Night and Info');
});
