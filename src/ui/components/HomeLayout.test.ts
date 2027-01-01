import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import { TROUBLE_BREWING } from '../../data/scripts';
import { HistoryRow, HomeTitle, NextGame, ScriptList, SessionCard } from './HomeLayout';
import { DesignSwitch } from './DesignSwitch';

const noop = () => undefined;
const robin = { id: 'r', name: 'Robin', face: null };
const jade = { id: 'j', name: 'Jade', face: null };

it('keeps recap, move and delete separate and only offers the last two to Storytellers', () => {
  const row = { number: 3, good: true, time: '1h', tokens: 'Imp', review: noop, redesigned: true };
  const manage = { move: noop, remove: noop };
  const host = renderToStaticMarkup(createElement(HistoryRow, { ...row, manage }));
  expect(host.match(/<button/g)).toHaveLength(3);
  expect(host).toMatch(/Imp.*<\/button>.*aria-label="Move game 3 to another host"[^>]*><svg/);
  expect(host).toMatch(/aria-label="Delete game 3"[^>]*><svg/);
  const guest = renderToStaticMarkup(createElement(HistoryRow, row));
  expect(guest.match(/<button/g)).toHaveLength(1);
  expect(guest).toContain('Good won');
  expect(guest).not.toMatch(/Move game|Delete game/);
  const classic = renderToStaticMarkup(
    createElement(HistoryRow, { ...row, manage, redesigned: false }),
  );
  expect(classic).toMatch(/>Delete<\/button>.*>Move<\/button>/);
});

it('puts the design switch before the clickable location only on live Home', () => {
  const location = 'River House';
  const controls = { design: createElement(DesignSwitch), switchLocation: noop };
  const home = renderToStaticMarkup(createElement(HomeTitle, { location, controls }));
  expect(home).toMatch(/ruby\.svg.*The Grim Hour.*New design.*Switch location · River House/);
  expect(renderToStaticMarkup(createElement(HomeTitle, { location }))).not.toContain('<button');
});

it('opens a character summary from every role with abilities hidden or shown on live Home', () => {
  const script = TROUBLE_BREWING;
  const props = {
    start: noop,
    rows: [{ id: script.id, name: script.name, script, ready: [], sizes: [10], prepare: noop }],
    opened: [script.id],
    busy: false,
    count: 10,
    inspect: noop,
    expand: noop,
    query: null,
    search: noop,
  };
  for (const abilities of [[], [script.id]]) {
    const live = renderToStaticMarkup(
      createElement(ScriptList, { ...props, abilities, read: noop }),
    );
    expect(live.match(/aria-haspopup="dialog"/g)).toHaveLength(script.characterIds.length);
    expect(live.includes('You start knowing')).toBe(abilities.length > 0);
    const sample = renderToStaticMarkup(createElement(ScriptList, { ...props, abilities }));
    expect(sample).not.toContain('aria-haspopup="dialog"');
  }
});

it('keeps the current game separate from the next guest list', () => {
  const active = renderToStaticMarkup(
    createElement(SessionCard, {
      session: {
        name: 'Night Shift',
        phase: 'Night 3',
        setup: false,
        resume: noop,
        end: noop,
        time: { iso: '2026-10-02T09:40:00Z', label: 'Opened 2 Oct · 7:40 pm' },
      },
      count: 10,
    }),
  );
  const next = renderToStaticMarkup(
    createElement(NextGame, { coming: [jade], storyteller: robin, edit: noop }),
  );
  expect(active).toContain('Night 3');
  expect(active).toContain('10 players');
  expect(active).not.toContain('<details');
  expect(active).toContain('Opened 2 Oct · 7:40 pm');
  expect(active).toContain('End game');
  expect(next).toContain('Edit attendance, 1 player');
  expect(next).toContain('Robin');
  expect(next).not.toContain('Sam');
  const guest = renderToStaticMarkup(
    createElement(NextGame, { coming: [jade], storyteller: robin, edit: noop, viewing: true }),
  );
  expect(guest).toContain('Jade');
  expect(guest).not.toContain('Robin');
});

it('keeps bag counts and preparation available while hosting and unsupported imports review-only', () => {
  const row = { sizes: [9, 10], details: noop, prepare: noop };
  const html = renderToStaticMarkup(
    createElement(ScriptList, {
      start: noop,
      rows: [
        {
          ...row,
          id: TROUBLE_BREWING.id,
          name: TROUBLE_BREWING.name,
          script: TROUBLE_BREWING,
          ready: [
            { ...robin, total: 2 },
            { ...jade, total: 1 },
          ],
        },
        { ...row, id: 'custom-import', name: 'Missing roles', ready: [] },
      ],
      opened: [TROUBLE_BREWING.id],
      abilities: [],
      busy: true,
      count: 10,
      inspect: noop,
      expand: noop,
      query: null,
      search: noop,
    }),
  );
  expect(html).toContain('10 players · 3 bags ready');
  expect(html).toContain('Robin ×2');
  expect(html).toContain('Show abilities');
  expect(html).toContain('<span>Show abilities</span>');
  expect(html.match(/aria-label="Print &amp; export"/g)).toHaveLength(1);
  expect(html.indexOf('Print &amp; export')).toBeLessThan(html.indexOf('Show abilities'));
  expect(html).not.toContain('>Characters<');
  expect(html).toContain('Close sheet');
  expect(html).toContain('aria-haspopup="dialog"');
  expect(html.match(/Host game · /g)).toHaveLength(1);
  expect(html.match(/Prepare bag · /g)).toHaveLength(1);
  expect(html).toContain('Unplayable · Review sheet');
});
