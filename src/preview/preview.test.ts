import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { it, expect } from 'vitest';
import { TROUBLE_BREWING } from '../data/scripts';
import { Bag } from './Bag';
import { Home } from './Home';
import { Day, SeatInfo } from './Day';
import { Night } from './Night';
import { getCharacter, NIGHT_SHEET } from '../data/characters';
import { players } from './sample';
import { previewLink, readPreviewLink } from './links';

const ignore = () => undefined;

it('keeps saved combinations on the cached preview URL and recognises old player links', () => {
  const base = 'https://example.org/preview/';
  const { initial, number } = readPreviewLink(
    new URL(base + '?page=night&mobile=360&looks=BCBD#0'),
  );
  expect(number).toBe(0);
  for (const handoff of [null, 0, 1, 2]) {
    const link = new URL(previewLink('/preview/', initial, handoff), base);
    expect(link.pathname + link.search).toBe('/preview/');
    const restored = readPreviewLink(link);
    expect(restored.number).toBe(handoff);
    expect(restored.initial.get('looks')).toBe('BCBD');
    expect(restored.initial.get('mobile')).toBe('360');
    expect(restored.initial.get('page')).toBe('night');
  }
});
it('keeps the selected wake and the next character clear at the far end of the timeline', () => {
  for (const layout of [0, 1, 2, 3]) {
    const html = renderToStaticMarkup(
      createElement(Night, {
        info: ignore,
        undo: ignore,
        rewind: ignore,
        layout,
        wake: 'butler',
        go: ignore,
        expanded: false,
        open: ignore,
        answer: 2,
        pick: ignore,
        share: ignore,
        back: ignore,
        deadMonk: false,
        poisoned: true,
      }),
    );
    expect(html).toContain('Wake 7 of 8');
    expect(html).toContain('Wake Alex');
    expect(html).toContain('Next · Spy');
    expect(html).not.toContain('Show Maya');
    expect(html).not.toContain('Maya is poisoned');
    expect(html).toContain('class="timeline"');
    expect(html).toContain('class="progress"');
    expect(html).toContain('Back to Home');
    expect(html.match(/class="done-mark"/g)).toHaveLength(6);
    expect(html).not.toContain('Previous wake');
    expect(html).toContain('Info · Storyteller’s guide');
    expect(html).toContain('Undo');
  }
});

it('keeps all three editions and the example library available with every Home layout', () => {
  for (const layout of [0, 1, 2, 3]) {
    const home = renderToStaticMarkup(
      createElement(Home, {
        layout,
        art: layout,
        host: ignore,
        opened: [TROUBLE_BREWING.id],
        inspect: ignore,
        abilities: [TROUBLE_BREWING.id],
        expand: ignore,
        saved: [],
        reopen: ignore,
        session: { script: TROUBLE_BREWING, stage: 'day', count: 10 },
        resume: ignore,
        coming: players.map((p) => p.name),
        showPanel: ignore,
        query: null,
        search: ignore,
        added: 0,
        add: ignore,
      }),
    );
    expect(home).toContain('Edit attendance, 10 players');
    expect(home).toContain('End game');
    expect(home).not.toContain('type="search"');
    expect(home.match(/Host game · /g)).toHaveLength(11);
    expect(home).not.toContain('disabled=""');
    expect(home.match(/aria-haspopup="dialog"/g)).toHaveLength(11);
    expect(home).not.toMatch(/Character sheet|End the current game|Host with tonight/);
    expect(home.match(/class="abilities"/g)).toHaveLength(1);
    expect(home).toMatch(/Townsfolk.*?<\/h3><button class="abilities"/);
    expect(home).not.toContain('Edit guests');
    expect(home.match(/aria-expanded="true"/g)).toHaveLength(1);
    expect(home.match(/data-team=/g)).toHaveLength(4);
    expect(home).toContain(getCharacter('empath').ability);
    expect(home).not.toContain('Remove Empath');
    expect(home.indexOf('Tonight')).toBeLessThan(home.indexOf('Scripts'));
    expect(home.match(/Prepare bag · /g)).toHaveLength(11);
    expect(home.indexOf('Sects &amp; Violets')).toBeLessThan(home.indexOf('Night Shift'));
    expect(home.indexOf('Night Shift')).toBeLessThan(home.indexOf('Changing Hands'));
    expect(home).not.toMatch(/\d+ characters/);
  }
});

it('keeps the four teams visible and offers a preview save with or without abilities', () => {
  const bag = (layout: number, abilities = false) =>
    renderToStaticMarkup(
      createElement(Bag, {
        layout,
        script: TROUBLE_BREWING,
        bag: ['empath'],
        count: 10,
        abilities,
        expand: ignore,
        problem: '',
        toggle: ignore,
        clear: ignore,
        random: ignore,
        back: ignore,
        save: ignore,
      }),
    );
  for (const layout of [0, 1, 2, 3]) {
    for (const abilities of [false, true]) {
      const view = bag(layout, abilities);
      expect(view).not.toContain('aria-expanded');
      expect(view).not.toContain('of 10 selected');
      expect(view.match(/class="abilities"/g)).toHaveLength(1);
      expect(view).toMatch(/Townsfolk.*?<\/h3><button class="abilities"/);
      expect(view.match(/data-team=/g)).toHaveLength(4);
      expect(view).toContain('Remove Empath');
      expect(view).toContain('>Empath<');
      expect(view).toContain('>Imp<');
      expect(view).toContain('>Recluse<');
      expect(view.includes(getCharacter('empath').ability)).toBe(abilities);
      expect(view).toContain('Save draft');
    }
  }
});
function day(privateView: boolean, nominations: boolean, layout: number) {
  return (
    renderToStaticMarkup(
      createElement(Day, {
        info: ignore,
        undo: ignore,
        privateView,
        layout,
        tokens: true,
        spent: [3],
        nominations,
        person: 0,
        seconds: 272,
        running: false,
        adjust: ignore,
        pause: ignore,
        hide: ignore,
        switchStage: ignore,
        back: ignore,
        focus: ignore,
      }),
    ) +
    renderToStaticMarkup(
      createElement(SeatInfo, { index: 0, privateView, spent: false, vote: ignore }),
    )
  );
}

it('keeps roles, private notes and character art off the public timer even with a seat selected', () => {
  for (const layout of [0, 1, 2, 3])
    for (const nominations of [true, false]) {
      const hidden = day(false, nominations, layout);
      expect(hidden).not.toContain('seat-mark');
      expect(hidden).toContain('seat-shroud');
      expect(hidden).toContain('Maya');
      expect(hidden).toContain('Info · Storyteller’s guide');
      expect(hidden).toContain('Undo');
      expect(hidden).toContain('Storyteller</small>Robin');
      expect(hidden.includes('<button class="dial"')).toBe(!nominations);
      expect(hidden.includes('Tap to start')).toBe(!nominations);
      expect(hidden).toContain('Back to Home');
      expect(hidden).not.toContain('Things to watch');
      expect(hidden).not.toContain('characters/');
      for (const p of players) expect(hidden).not.toContain(getCharacter(p.role).name);
      const revealed = day(true, nominations, layout);
      expect(revealed.match(/seat-mark /g)).toHaveLength(2);
      expect(revealed).toContain('>Poisoned<');
      expect(revealed).toContain('>Shot ready<');
      expect(revealed).toContain('Things to watch');
      expect(revealed).toContain('Empath');
    }
});

it('presents the fictional night in official order with the answer chosen for the demonstration', () => {
  const night = renderToStaticMarkup(
    createElement(Night, {
      info: ignore,
      undo: ignore,
      rewind: ignore,
      wake: 'empath',
      go: ignore,
      answer: 2,
      pick: ignore,
      share: ignore,
      back: ignore,
      layout: 0,
      deadMonk: false,
      poisoned: false,
      expanded: true,
      open: ignore,
    }),
  );
  const names = players
    .filter((p) => p.woken)
    .sort((a, b) => NIGHT_SHEET.otherNight.indexOf(a.role) - NIGHT_SHEET.otherNight.indexOf(b.role))
    .map((p) => p.name);
  expect(night).toContain('Wake 4 of 8');
  expect(night).toContain('class="timeline"');
  expect(night).not.toContain('card wake');
  const order = night.slice(night.lastIndexOf('<ol'));
  const positions = names.map((n) => order.indexOf(n));
  expect(positions.every((i) => i >= 0)).toBe(true);
  expect(positions).toEqual([...positions].sort((a, b) => a - b));
  expect(night).toContain('Show Maya 2');
});

it('excludes the dead Monk from the wake count and waits for a private choice for poisoned Maya', () => {
  for (const layout of [0, 1, 2, 3]) {
    const night = renderToStaticMarkup(
      createElement(Night, {
        info: ignore,
        undo: ignore,
        rewind: ignore,
        wake: 'empath',
        go: ignore,
        layout,
        deadMonk: true,
        poisoned: true,
        answer: null,
        expanded: true,
        pick: ignore,
        share: ignore,
        back: ignore,
        open: ignore,
      }),
    );
    expect(night).toContain('Isla · Monk · Dead, skipped');
    expect(night).toContain('Scroll to later wakes');
    expect(night).toContain('Dead · skipped');
    expect(night).toContain('Wake 3 of 7');
    expect(night).toContain('Maya is poisoned');
    expect(night).toContain('Choose a number');
    expect(night).not.toContain('aria-pressed="true"');
    expect(night).not.toContain('Show Maya ');
  }
});
