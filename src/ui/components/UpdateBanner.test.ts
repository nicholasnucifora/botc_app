import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import * as appUpdates from '../../app/appUpdates';
import { DesignSwitch } from './DesignSwitch';
import { CheckForUpdates } from './UpdateBanner';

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

it('labels both positions on the design switch and explains which pages change', () => {
  const html = renderToStaticMarkup(createElement(DesignSwitch));
  expect(html).toContain('aria-label="New design"');
  expect(html).toContain('aria-checked="false"');
  expect(html).toContain('>Old<');
  expect(html).toContain('>New<');
  expect(html).toContain('Bag, Day, Night and Info');
});
