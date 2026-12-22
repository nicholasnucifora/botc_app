import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { TROUBLE_BREWING } from '../../../data/scripts';
import { buildGame, apply, until } from '../../../engine/testing/builders';
import { liveChanges } from '../../../engine/setup/announcements';
import { FabledLoricPicker } from './StorytellerCharactersPicker';
import { LiveAnnouncements } from './LiveAnnouncements';

vi.mock('../../useGame', () => ({ useGame: () => ({ dispatch: vi.fn() }) }));

const day = buildGame(
  [
    ['Eve', 'imp'],
    ['Josh', 'monk'],
    ['Dom', 'chef'],
    ['Jen', 'mayor'],
  ],
  until({ kind: 'day', day: 1 }),
);
const picker = {
  script: TROUBLE_BREWING,
  chosenNote: 'In play',
  bagIds: [],
  onToggle: vi.fn(),
  onClose: vi.fn(),
};

it('has no route back to setup choices during play', () => {
  const setup = renderToStaticMarkup(createElement(FabledLoricPicker, { ...picker, chosen: [] }));
  expect(setup).toContain('Gardener');
  expect(setup).toContain('Browse by purpose');
  const live = renderToStaticMarkup(
    createElement(FabledLoricPicker, { ...picker, chosen: [], live: day }),
  );
  expect(live).not.toMatch(
    /Gardener|Pope|Sentinel|Browse by purpose|Setup choices|Setup only|Build the bag/i,
  );
  expect(live.match(/class="extra-token"/g)).toHaveLength(4);
  const old = apply(day, { type: 'StorytellerCharacterAdded', characterId: 'gardener' });
  const reference = renderToStaticMarkup(
    createElement(FabledLoricPicker, { ...picker, chosen: old.storytellerCharacters, live: old }),
  );
  expect(reference).toContain('Gardener');
  expect(reference).toContain('In play from setup');
  expect(reference.match(/class="extra-token"/g)).toHaveLength(4);
  expect(reference).not.toContain('Remove');
});

it('names just the changes and distinguishes public words from private guidance', () => {
  const state = apply(day, { type: 'StorytellerCharacterAdded', characterId: 'fiddler' });
  const changes = liveChanges(state, ['fiddler', 'doomsayer', 'hellslibrarian']);
  const html = renderToStaticMarkup(
    createElement(LiveAnnouncements, { changes, onBack: vi.fn(), onDone: vi.fn() }),
  );
  expect(html).toContain('Read aloud to everyone');
  expect(html).toContain('Doomsayer call');
  expect(html).toContain('Broke silence');
  expect(html.match(/For you/g)).toHaveLength(2);
  expect(html).not.toMatch(/Fiddler|Eve\b|Josh|Dom|Jen|Grimoire|Imp\b/i);
});
