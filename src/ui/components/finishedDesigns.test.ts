import { GameHeader } from './GameHeader';
import { CharacterGrid } from './CharacterGrid';
import { getCharacter } from '../../data/characters';
import { ReferenceEntry } from '../Reference';
import { NoteParts } from './NoteParts';
import { ends, wins } from '../../engine/day/note';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { it, expect, vi } from 'vitest';
import * as friends from '../../app/friends';
import { TROUBLE_BREWING } from '../../data/scripts';
import { replay } from '../../engine/reducer';
import { seatEvents, until } from '../../engine/testing/builders';
import { BagSummary } from './BagPresentation';
import { GrimoireView } from './GrimoireView';
import { TownSquare } from '../screens/day/TownSquare';
import { NominationClock, TimedNomination } from './NominationClock';
import { MinuteControls } from './DayTable';
import { DEFAULT_TIMER_SETTINGS } from '../../app/timing';
import { DayReminders } from './DayReminders';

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
  const shown = renderToStaticMarkup(createElement(GrimoireView, { state, centre }));
  const hidden = renderToStaticMarkup(createElement(TownSquare, { state, centre }));
  for (const view of [shown, hidden]) {
    expect(view).toContain('class="circle"');
    expect(view).toContain('class="story-seat"');
    expect(view.match(/class="medal"/g)).toHaveLength(6);
    expect(view).toMatch(/Nominations.*4:30.*Tap to pause.*−30s.*\+30s/);
    expect(view).not.toMatch(/▶|Ⅱ|Start timer|End timer/);
    expect(view).toContain('Add 30 seconds');
    expect(view).toContain('Remove 30 seconds');
  }
  expect(shown).toContain('seat-mark ');
  expect(hidden).not.toContain('seat-mark ');
  expect(shown).toMatch(/Unused/);
  expect(shown).toMatch(/Shot ready/);
  expect(shown).toMatch(/day-extras/);
  expect(hidden).not.toMatch(/Unused|Shot ready|day-extras|Sentinel|Virgin|Slayer|Imp/);
  const classic = renderToStaticMarkup(createElement(GrimoireView, { state }));
  expect(classic).not.toMatch(/day-extras|round-time/);
  expect(classic).toContain('Unused');
  expect(classic).toContain('Shot ready');
});

it('keeps unphotographed names readable in messages, including inside outcomes', () => {
  const state = replay(
    seatEvents([
      ['Bernie', 'slayer'],
      ['Zac', 'imp'],
    ]),
  );
  const render = (roleIcons: boolean) =>
    renderToStaticMarkup(
      createElement(NoteParts, {
        state,
        roleIcons,
        parts: [
          { player: 'bernie' },
          ' can shoot once. If ',
          { player: 'bernie' },
          ' shoots ',
          ends({ player: 'zac' }, ', ', wins('good')),
        ],
      }),
    );
  const text = render(false);
  expect(text).toMatch(/Bernie.*can shoot once.*Bernie.*Zac.*good wins/);
  expect(text).not.toContain('avatar-initial');
  expect(render(true)).toMatch(/Slayer.*Bernie.*Imp.*Zac/);
  const photos = vi.spyOn(friends, 'usePlayerPhotos').mockReturnValue({ bernie: '/bernie.jpg' });
  try {
    for (const withRoles of [true, false]) {
      const mixed = render(withRoles);
      expect(mixed.match(/src="\/bernie.jpg"/g)).toHaveLength(2);
      expect(mixed).toContain('<strong>Zac</strong>');
      expect(mixed).not.toContain('avatar-initial');
    }
  } finally {
    photos.mockRestore();
  }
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

it('keeps extra time available in overtime and starts both speeches separately from the day clock', () => {
  const noop = () => {};
  const buttons = renderToStaticMarkup(
    createElement(MinuteControls, { expired: true, adjust: noop }),
  );
  expect(buttons).toMatch(/<button disabled="">−1 min<\/button><button>\+1 min/);
  const speech = (
    stage: '' | 'Accusation' | 'Defence',
    left = DEFAULT_TIMER_SETTINGS.speechMinutes * 60_000,
  ) =>
    renderToStaticMarkup(
      createElement(TimedNomination, {
        stage,
        left,
        advance: noop,
        close: noop,
        extend: noop,
      }),
    );
  expect(speech('')).toContain('>Timed nomination</button>');
  expect(speech('')).not.toMatch(/each side|Accusation|Defence/);
  expect(speech('Accusation')).toMatch(/Accusation.*1:00.*\+30 sec.*Defence/);
  expect(speech('Defence')).toMatch(/Defence.*1:00.*\+30 sec.*Done/);
  expect(speech('Accusation')).toContain('aria-label="Close timed nomination"');
  expect(speech('Accusation')).not.toMatch(/>Close<|data-expired/);
  expect(speech('Defence', -5000)).toMatch(/role="timer" data-expired="true">\+0:05<\/span>/);
  expect(speech('Defence', 30_000)).not.toContain('data-expired');
});

it('keeps urgent private decisions in view when the reminders are folded', () => {
  const html = renderToStaticMarkup(
    createElement(DayReminders, {
      items: [
        { icon: 'duchess', content: 'Visitors' },
        { icon: 'angel', content: 'Protection' },
        { icon: 'baron', content: 'Extra Outsiders' },
        { icon: 'mayor', content: 'Final three', priority: true },
        {
          icon: 'virgin',
          content: 'First nomination',
          act: { label: 'Virgin nominated', kind: 'virgin', actorId: 'isla' },
        },
      ],
      onAct: () => {},
      onMark: () => {},
    }),
  );
  expect(html).toMatch(
    /Things to watch · 5.*Virgin nominated.*Final three.*Visitors.*Show 2 more reminders/,
  );
  expect(html).not.toMatch(/Protection|Extra Outsiders/);
});
