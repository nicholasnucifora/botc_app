import { GameHeader } from './GameHeader';
import { CharacterGrid } from './CharacterGrid';
import { getCharacter } from '../../data/characters';
import { ReferenceEntry } from '../Reference';
import { NoteParts } from './NoteParts';
import { ends, wins } from '../../engine/day/note';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { it, expect } from 'vitest';
import { TROUBLE_BREWING } from '../../data/scripts';
import { replay } from '../../engine/reducer';
import { seatEvents, until } from '../../engine/testing/builders';
import { BagSummary } from './BagPresentation';
import { GrimoireView } from './GrimoireView';
import { TownSquare } from '../screens/day/TownSquare';
import { NominationClock } from './NominationClock';

it('shows the deal in team and sheet order, keeping duplicates and the separate table rules', () => {
  const ids = ['imp', 'chef', 'baron', 'chef', 'recluse', 'washerwoman', 'matron'];
  const html = renderToStaticMarkup(
    createElement(BagSummary, {
      script: TROUBLE_BREWING,
      ids,
      extras: ['pope', 'sentinel'],
      remove: () => {},
      children: 'Save bag',
    }),
  );
  expect([...html.matchAll(/alt="([^"]+)"/g)].map((m) => m[1])).toEqual([
    'Washerwoman',
    'Chef',
    'Chef',
    'Recluse',
    'Baron',
    'Imp',
    'Matron',
    'Pope',
    'Sentinel',
  ]);
  expect(html).toMatch(/Save bag.*summary-effects.*Fabled &amp; Loric/);
  expect(html).not.toMatch(/No player seats|Remove Matron|Remove Sentinel/);
  expect(ids[0]).toBe('imp');
});
it('uses the same clock in private and public circles without exposing roles or reminders', () => {
  const state = replay([
    ...seatEvents([
      ['Joe', 'virgin'],
      ['Ella', 'imp'],
      ['Liam', 'slayer'],
      ['Maya', 'empath'],
      ['Sam', 'mayor'],
    ]),
    { type: 'StorytellerCharacterAdded', characterId: 'sentinel' },
    ...until({ kind: 'day', day: 1 }),
    { type: 'NominationsOpened' },
  ]);
  const centre = createElement(NominationClock, {
    left: 270000,
    running: true,
    adjust: () => {},
    pause: () => {},
  });
  const shown = renderToStaticMarkup(
    createElement(GrimoireView, { state, centre, readyShots: ['liam'] }),
  );
  const hidden = renderToStaticMarkup(createElement(TownSquare, { state, centre }));
  for (const view of [shown, hidden]) {
    expect(view).toContain('class="circle"');
    expect(view).toContain('class="story-seat"');
    expect(view.match(/class="medal"/g)).toHaveLength(6);
    expect(view).toContain('4:30');
    expect(view).toContain('Add 30 seconds');
    expect(view).toContain('Remove 30 seconds');
  }
  expect(shown).toContain('seat-mark ');
  expect(hidden).not.toContain('seat-mark ');
  expect(shown).toMatch(/Unused/);
  expect(shown).toMatch(/Shot ready/);
  expect(shown).toMatch(/day-extras/);
  expect(hidden).not.toMatch(/Unused|Shot ready|day-extras|Sentinel|Virgin|Slayer|Imp/);
  expect(renderToStaticMarkup(createElement(GrimoireView, { state }))).not.toMatch(
    /day-extras|Unused|round-time/,
  );
});

it('marks the winning team independently from the fact that the game ends', () => {
  const state = replay(seatEvents([['Ella', 'imp']]));
  const note = (team: 'good' | 'evil') =>
    renderToStaticMarkup(createElement(NoteParts, { parts: [ends(wins(team))], state }));
  expect(note('good')).toContain('ends good-win');
  expect(note('evil')).not.toContain('good-win');
});

it('keeps the finished navigation and team controls when using real game picks', () => {
  const header = renderToStaticMarkup(
    createElement(GameHeader, {
      title: 'Day 2',
      script: 'My own script',
      back: () => {},
      info: () => {},
      undo: undefined,
      tools: 'Switch',
    }),
  );
  expect(header).toMatch(/Back to Home.*Day 2.*My own script.*Switch.*Storyteller’s guide.*Undo/);
  const grid = renderToStaticMarkup(
    createElement(CharacterGrid, {
      choices: TROUBLE_BREWING.characterIds.map((id) => ({
        character: getCharacter(id),
        selected: id === 'imp',
      })),
      onPick: () => {},
      bagView: { counts: { townsfolk: 0, outsider: 0, minion: 0, demon: 1 }, guide: null },
    }),
  );
  expect(grid).toContain('class="script-sheet selectable"');
  expect(grid.match(/class="team-rule"/g)).toHaveLength(4);
  expect(grid.match(/Show abilities/g)).toHaveLength(1);
  expect(grid).toMatch(/data-team="demon".*aria-pressed="true".*Imp/);
});
it("uses the full reference entry with live tools, including the script's jinxes", () => {
  const guide = renderToStaticMarkup(
    createElement(ReferenceEntry, { role: 'imp', nav: 'Back to Info', jinxes: 'Find a jinx' }),
  );
  expect(guide).toMatch(
    /Back to Info.*guide-intro.*How to run it.*What to watch for.*Find a jinx.*official wiki/,
  );
});
