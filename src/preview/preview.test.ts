import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { it, expect } from 'vitest';
import { TROUBLE_BREWING } from '../data/scripts';
import { makeExample } from './bagExamples';
import { nightReading, vortoxSheet } from './situations';
import { ChoiceCircle } from './ChoiceCircle';
import { PickTwo, PassBack } from './Fortune';
import { Info } from './Info';
import type { Situations } from './sample';
import { Bag } from './Bag';
import { Home } from './Home';
import { dayTable } from './situations';
import { Day, SeatInfo } from './Day';
import { Night } from './Night';
import { CHARACTERS, getCharacter, NIGHT_SHEET } from '../data/characters';
import { players, nightStep, defaultArt, type Page } from './sample';
import { Toolbar } from './Controls';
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
it('keeps the fresh preview URL across artwork changes and handoff reloads', () => {
  const params = new URLSearchParams({ page: 'night', looks: 'BADA', art: 'O' });
  const link = new URL(previewLink('/preview/', params, 0, 'new-build'), 'https://example.org');
  expect(link.search).toBe('?release=new-build');
  const { initial, number } = readPreviewLink(link);
  expect(number).toBe(0);
  expect(initial.get('art')).toBe('O');
  expect(initial.get('looks')).toBe('BADA');
});
it('keeps Home adjustable in Maybe and puts the ability switch inside Info', () => {
  const controls = (page: Page) =>
    renderToStaticMarkup(
      createElement(Toolbar, {
        page,
        navigate: ignore,
        layout: 0,
        change: ignore,
        desktop: true,
        phone: 390,
        device: ignore,
        both: false,
        light: false,
        setTone: ignore,
        art: -1,
        paint: ignore,
        poisoned: false,
        poison: ignore,
        deadMonk: false,
        skip: ignore,
        tokens: true,
        mark: ignore,
      }),
    );
  const night = controls('night');
  expect(night).toMatch(
    /aria-label="Maybe".*?>home<\/button>.*?>bag<\/button>.*?>day<\/button>.*?>night<\/button>.*?>info<\/button>/,
  );
  expect(night).toContain('Monk dead');
  expect(night).toContain('Poisoned');
  for (const page of ['night', 'day'] as const)
    expect(controls(page)).not.toContain('Layout preset');
  expect(controls('home')).toContain('Layout preset');
  expect(controls('popups')).toContain('Layout preset');
  expect(controls('bag')).toContain('Layout preset');
  expect(controls('info')).not.toContain('Layout preset');
  for (const page of ['bag', 'day', 'night'] as const)
    expect(controls(page)).toContain('Preview situation');
  expect(controls('home')).not.toContain('Background');
  expect(defaultArt[1]).toBe(0);
  expect(new Set(defaultArt).size).toBe(4);
});

it('moves from Maya to Finn after handback or Skip, bypassing the Monk only when dead', () => {
  for (const dead of [false, true]) {
    const { next } = nightStep('empath', dead);
    expect(next).toMatchObject({ name: 'Finn', role: 'fortuneteller' });
    expect(nightStep(next!.role, dead).previous?.role).toBe('empath');
    expect(nightStep('poisoner', dead).next?.role).toBe(dead ? 'imp' : 'monk');
    expect(nightStep('spy', dead).next).toBeUndefined();
  }
});

it('keeps the selected wake and the next character clear at the far end of the timeline', () => {
  const html = renderToStaticMarkup(
    createElement(Night, {
      info: ignore,
      undo: ignore,
      rewind: ignore,
      wake: 'butler',
      go: ignore,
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
  expect(html).toContain('>Skip</button>');
  expect(html).toContain('aria-description="Next · Spy"');
  expect(html).not.toContain('Show Maya');
  expect(html).not.toContain('Maya is poisoned');
  expect(html).toContain('class="timeline"');
  expect(html).toContain('class="progress"');
  expect(html.indexOf('class="progress"')).toBeLessThan(html.indexOf('class="timeline"'));
  expect(html).not.toContain('order-toggle');
  expect(html).not.toContain('class="order"');
  expect(html).not.toContain('>Wake 7 of 8<');
  expect(html).toContain('Back to Home');
  expect(html.match(/class="done-mark"/g)).toHaveLength(6);
  expect(html).not.toContain('Previous wake');
  expect(html).toContain('Info · Storyteller’s guide');
  expect(html).toContain('Undo');
});

it('keeps all three editions and the example library available with every Home layout', () => {
  for (const layout of [0, 1, 2, 3]) {
    const home = renderToStaticMarkup(
      createElement(Home, {
        layout,
        art: defaultArt[layout]!,
        host: ignore,
        opened: [TROUBLE_BREWING.id],
        inspect: ignore,
        abilities: [TROUBLE_BREWING.id],
        expand: ignore,
        saved: [],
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
    expect(home).toContain('<h1>The Grim Hour</h1>');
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
    expect(home).not.toContain('Tonight');
    expect(home).toContain('Next game');
    expect(home).toContain('data-panel="' + layout + '"');
    expect(home).toContain('hero art-' + defaultArt[layout]);
    expect(home.indexOf('Next game')).toBeLessThan(home.indexOf('Scripts'));
    expect(home.match(/class="sheet-actions"/g)).toHaveLength(11);
    expect(home.match(/Prepare bag · /g)).toHaveLength(11);
    expect(home.indexOf('Sects &amp; Violets')).toBeLessThan(home.indexOf('Night Shift'));
    expect(home.indexOf('Night Shift')).toBeLessThan(home.indexOf('Changing Hands'));
    expect(home).not.toMatch(/\d+ characters/);
  }
});

it('displays picks in team and printed sheet order without changing how the bag was made', () => {
  const characterIds = [
    'imp',
    'monk',
    'baron',
    'saint',
    'investigator',
    'drunk',
    'poisoner',
    'chef',
  ];
  const bag = ['imp', 'chef', 'poisoner', 'monk', 'drunk', 'baron', 'saint'];
  const original = [...bag];
  const view = renderToStaticMarkup(
    createElement(Bag, {
      script: { ...TROUBLE_BREWING, characterIds },
      bag,
      count: 10,
      abilities: false,
      expand: ignore,
      toggle: ignore,
      clear: ignore,
      save: ignore,
      problem: '',
      random: ignore,
      back: ignore,
    }),
  );
  expect([...view.matchAll(/aria-label="Remove ([^"]+)"/g)].map((m) => m[1])).toEqual([
    'Monk',
    'Chef',
    'Saint',
    'Drunk',
    'Baron',
    'Poisoner',
    'Imp',
  ]);
  expect(bag).toEqual(original);
});

it('keeps the four teams visible and blocks saving an incomplete bag with or without abilities', () => {
  const bag = (abilities = false) =>
    renderToStaticMarkup(
      createElement(Bag, {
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
  for (const abilities of [false, true]) {
    const view = bag(abilities);
    expect(view).not.toContain('aria-expanded');
    expect(view).not.toContain('of 10 selected');
    expect(view.match(/class="abilities"/g)).toHaveLength(1);
    expect(view).toMatch(/Townsfolk.*?<\/h3><button class="abilities"/);
    expect(view.match(/data-team=/g)).toHaveLength(4);
    expect(view.match(/title="Jump to /g)).toHaveLength(4);
    expect(view).toContain('Remove Empath');
    expect(view).toContain('>Empath<');
    expect(view).toContain('>Imp<');
    expect(view).toContain('>Recluse<');
    expect(view.includes(getCharacter('empath').ability)).toBe(abilities);
    expect(view).toContain('Choose 9 more characters');
    expect(view).toMatch(/disabled=""[^>]*>Save bag/);
    const controls = view.slice(view.indexOf('class="picked-roles"'));
    expect(controls.indexOf('class="bag-actions"')).toBeGreaterThan(
      controls.indexOf('Remove Empath'),
    );
    expect(controls).toContain('aria-haspopup="dialog"');
    expect(controls.indexOf('Clear bag')).toBeGreaterThan(0);
    expect(controls.indexOf('Save bag')).toBeGreaterThan(controls.indexOf('Clear bag'));
  }
});
function day(
  privateView: boolean,
  nominations: boolean,
  layout: number,
  scene: Situations['day'] = 'current',
  elapsed = 0,
  changes: import('../engine/model/events').GameEvent[] = [],
) {
  return (
    renderToStaticMarkup(
      createElement(Day, {
        table: dayTable(scene, nominations, changes),
        record: ignore,
        width: 390,
        light: false,
        elapsed,
        info: ignore,
        undo: ignore,
        privateView,
        layout,
        tokens: true,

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
      createElement(SeatInfo, {
        table: dayTable(scene, nominations, changes),
        record: ignore,
        index: 0,
        privateView,
      }),
    )
  );
}

it('keeps roles, private notes and character art off the public timer even with a seat selected', () => {
  for (const layout of [0, 1, 2, 3])
    for (const nominations of [true, false]) {
      const hidden = day(false, nominations, layout);
      expect(hidden).not.toContain('seat-mark');
      expect(hidden).toContain('seat-shroud');
      expect(hidden).toContain('vote-dot used');
      expect(hidden).toContain('Leo dead vote spent');
      expect(hidden).toContain('Nina dead vote available');
      expect(hidden).toContain('Maya');
      expect(hidden).toContain('Info · Storyteller’s guide');
      expect(hidden).toContain('Undo');
      expect(hidden).not.toContain('class="legend"');
      if (!nominations) expect(hidden).toContain('>−1 min</button><button>+1 min</button>');
      expect(hidden.includes('class="timer-actions"')).toBe(!nominations);
      expect(hidden).toContain('Robin, the Storyteller');
      expect(hidden.indexOf('Robin, the Storyteller')).toBeGreaterThan(
        hidden.indexOf('class="circle"'),
      );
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
      expect(revealed).toContain('Robin, the Storyteller');
      expect(revealed).not.toContain('class="timer-actions"');
      expect(revealed).not.toContain('class="legend"');
      expect(revealed.indexOf('Things to watch')).toBeLessThan(
        revealed.indexOf(nominations ? 'End the day' : 'Open nominations'),
      );
      expect(revealed).toContain('Empath');
    }
});

it('keeps the core sheet when a game uses the Vortox variant', () => {
  const html = renderToStaticMarkup(
    createElement(Info, {
      layout: 0,
      script: vortoxSheet,
      origin: 'Night',
      back: ignore,
      change: ignore,
      state: { group: 'script', query: '', scriptId: TROUBLE_BREWING.id },
    }),
  );
  expect(html).toContain('Choose script · Trouble Brewing"');
  expect(html).not.toContain('aria-label="Vortox"');
});
it('numbers ordered attacks on the circle and keeps the Fortune Teller pair unnumbered', () => {
  const view = (ordered: boolean) =>
    renderToStaticMarkup(
      createElement(ChoiceCircle, {
        players: nightReading('shabaloth', false, null, false).circle,
        picked: ['theo', 'maya'],
        ordered,
        choose: ignore,
      }),
    );
  expect(view(true)).toMatch(
    /aria-label="Maya" aria-description="Choice 2".*aria-label="Theo" aria-description="Choice 1"/,
  );
  expect(view(false)).not.toContain('aria-description="Choice');
});
it('keeps private Virgin status out of the public view even after a nomination', () => {
  const shown = day(true, true, 3, 'virgin');
  expect(shown).toContain('Virgin nominated');
  expect(day(false, true, 3, 'virgin')).not.toMatch(/Unused|Virgin nominated/);
});
it('keeps a handback neutral', () => {
  const view = renderToStaticMarkup(createElement(PassBack, { finish: ignore }));
  expect(view).toContain('Hand back to the Storyteller');
  expect(view).not.toMatch(/Robin|Choices locked|return-seal/);
});
it('connects the private Virgin reminder to the first nomination only', () => {
  const discussion = day(true, false, 3, 'busy');
  expect(discussion).toContain('Unused');
  expect(discussion).not.toContain('Virgin nominated');
  const nom = day(true, true, 3, 'busy');
  expect(nom).not.toContain('Back to discussion');
  expect(nom.slice(nom.indexOf('Things to watch'), nom.indexOf('Day actions'))).toContain(
    'Virgin nominated',
  );
  expect(day(false, true, 3, 'busy')).not.toMatch(/Virgin|Unused/);
});
it('keeps optional daytime tools private and shows script-specific voting controls', () => {
  const town = day(false, false, 3, 'violets');
  expect(town).toContain('Juggler guesses');
  expect(town).not.toMatch(/Demon voted|Minion nominated|Day actions|Savant visit|Execution/);
  expect(day(true, false, 3, 'violets')).toContain('Savant visit');
  const vote = day(true, true, 3, 'violets');
  for (const label of [
    'Timed nomination',
    'Demon voted',
    'Minion nominated',
    'Record nomination',
    'Execution',
    'End the day',
  ])
    expect(vote).toContain(label);
  expect(day(true, true, 3)).not.toContain('Record nomination');
  expect(day(true, false, 3, 'moon')).toContain('Gossip was true');
  const busy = day(true, false, 3, 'busy');
  for (const label of [
    'Day actions',
    'Someone died',
    'Someone left',
    'Add Traveller',
    'Duchess visitors',
    'Slayer shot',
    'Broke silence',
    'Private goal',
    'Call Fiddler',
  ])
    expect(busy).toContain(label);
});
it('makes room on both sides of the grimoire when a Traveller joins', () => {
  for (const privateView of [false, true]) {
    expect(
      day(privateView, false, 3, 'current', 0, [
        { type: 'PlayerSeated', playerId: 'ivy', name: 'Ivy', seatIndex: 2 },
        { type: 'CharacterAssigned', playerId: 'ivy', characterId: 'judge' },
        { type: 'TravellerAlignmentSet', playerId: 'ivy', alignment: 'good' },
      ]),
    ).toContain('data-crowded="true"');
    expect(day(privateView, false, 3)).not.toContain('data-crowded');
  }
});
it('matches the shroud and vote status in the public seat details', () => {
  for (const spent of [false, true]) {
    const info = renderToStaticMarkup(
      createElement(SeatInfo, {
        index: 3,
        privateView: false,
        table: dayTable(
          'current',
          false,
          spent ? [] : [{ type: 'DeadVoteSet', playerId: 'leo', spent }],
        ),
        record: ignore,
      }),
    );
    expect(info).toContain('seat-shroud');
    expect(info).toContain('Dead');
    expect(info).toContain(spent ? 'Vote spent · Restore' : 'Vote available · Use');
    expect(info).not.toContain('Investigator');
  }
});

it('labels the required number for two unambiguous neighbours and keeps the official night order', () => {
  const showCount = (answer: number) =>
    renderToStaticMarkup(
      createElement(Night, {
        info: ignore,
        undo: ignore,
        rewind: ignore,
        wake: 'empath',
        go: ignore,
        answer,
        pick: ignore,
        share: ignore,
        back: ignore,
        deadMonk: false,
        poisoned: false,
      }),
    );
  const night = showCount(1);
  expect(night).not.toContain('data-overrides');
  expect(night).not.toContain('class="override"');
  for (const choice of [0, 2]) {
    const override = showCount(choice);
    expect(override).toContain('class="override"');
    expect(override).toContain('Manual override. Maya');
    expect(override).toContain('>Show Maya ' + choice + '</button>');
  }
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
  expect(night).toContain('Required · 1');
  expect(night.match(/class="alternative"/g)).toHaveLength(2);
  expect(night).not.toContain('disabled="">0</button>');
  expect(night).not.toContain('Suggested');
  expect(night).toContain('>Show Maya 1</button>');
  expect(night).toContain('aria-description="Next · Fortune Teller"');
});

it('excludes the dead Monk from the wake count and waits for a private choice for poisoned Maya', () => {
  const night = renderToStaticMarkup(
    createElement(Night, {
      info: ignore,
      undo: ignore,
      rewind: ignore,
      wake: 'empath',
      go: ignore,
      deadMonk: true,
      poisoned: true,
      answer: null,
      pick: ignore,
      share: ignore,
      back: ignore,
    }),
  );
  expect(night).toContain('Isla · Monk · Dead, skipped');
  expect(night).toContain('Scroll to later wakes');
  expect(night.match(/class="past"/g)).toHaveLength(2);
  expect(night.match(/class="now"/g)).toHaveLength(1);
  expect(night.match(/class="skipped"/g)).toHaveLength(1);
  expect(night).toContain('Wake 3 of 7');
  expect(night).toContain('Maya is poisoned');
  expect(night).toContain('Your choice');
  expect(night).not.toContain('class="alternative"');
  expect(night).not.toContain('data-overrides');
  expect(night).not.toContain('Required · 1');
  expect(night).toContain('seat-shroud');
  expect(night).toContain('Choose a number');
  expect(night).not.toContain('aria-pressed="true"');
  expect(night).not.toContain('Show Maya ');
});
it('makes required bag decisions open token grids and leaves both optional pickers available', () => {
  for (const scene of ['current', 'fortune', 'small'] as const) {
    const sample = makeExample(scene);
    const view = renderToStaticMarkup(
      createElement(Bag, {
        ...sample,
        changeDetails: ignore,
        abilities: false,
        expand: ignore,
        problem: '',
        toggle: ignore,
        clear: ignore,
        random: ignore,
        back: ignore,
        save: ignore,
      }),
    );
    expect(view.match(/<details class="optional-rules"/g)).toHaveLength(2);
    expect(view).toContain('Fabled &amp; Loric');
    expect(view).toContain('Travellers');
    expect(view).toContain('Gnome');
    expect(view).toContain('Storm Catcher');
    expect(view).toContain('Purpose');
    expect(view.match(/class="abilities"/g)).toHaveLength(3);
    if (scene === 'fortune')
      for (const label of ['Drunk thinks they are', 'Red herring', 'Demon bluffs'])
        expect(view).toContain('Random · ' + label);
    expect(view.includes('class="bag-choice" aria-label="Demon bluffs"')).toBe(scene !== 'small');
    expect(view.includes('class="bag-choice" aria-label="Drunk thinks they are"')).toBe(
      scene === 'fortune',
    );
    expect(view.includes('class="bag-choice" aria-label="Red herring"')).toBe(scene === 'fortune');
  }
});
it('blocks saving when four Minions replace two Townsfolk even at the correct total', () => {
  const sample = makeExample('current');
  const bag = sample.bag
    .filter((id) => !['mayor', 'chef'].includes(id))
    .concat('scarletwoman', 'baron');
  const html = renderToStaticMarkup(
    createElement(Bag, {
      ...sample,
      bag,
      abilities: false,
      expand: ignore,
      problem: '',
      toggle: ignore,
      clear: ignore,
      random: ignore,
      back: ignore,
      save: ignore,
      changeDetails: ignore,
    }),
  );
  expect(html).toContain('Adjust the teams for 10 players');
  expect(html).toContain('Remove 2 Minions');
  expect(html).toContain('Add 2 Outsiders');
  expect(html).toMatch(/disabled=""[^>]*>Save bag/);
  expect(html).not.toContain('Save draft');
});
it('shows execution and shot consequences only to the Storyteller, suppressing empty lists', () => {
  expect(day(true, false, 3, 'final')).not.toContain('Things to watch');
  const end = day(true, true, 3, 'final');
  expect(end).toContain('the game ends and good wins');
  expect(end).toContain('the game ends and evil wins');
  expect(end).toContain('impact ends good-win">the game ends and good wins');
  expect(end).toContain('impact ends">the game ends and evil wins');
  expect(day(true, false, 3, 'heir')).toContain('impact continues');
  expect(day(false, true, 3, 'final')).not.toContain('good wins');
  expect(day(false, false, 3, 'busy')).not.toContain('Red herring');
  expect(day(true, false, 3, 'busy')).toContain('Red herring');
});
it('keeps the Buddhist cue inside the clock and the rule tray private', () => {
  for (const visible of [true, false]) {
    const before = day(visible, false, 3, 'buddhist', 119);
    const after = day(visible, false, 3, 'buddhist', 120);
    expect(before).toMatch(/class="dial".*?Veterans listen.*?0:01.*?Tap to start/);
    expect(after).toContain('Everyone may speak');
    expect(after).not.toContain('public-cue');
    expect(after.includes('class="rule-tray"')).toBe(visible);
    expect(day(visible, true, 3, 'buddhist', 120)).not.toContain('Everyone may speak');
  }
});
it('lists all official characters in the seven team indexes', () => {
  const groups = ['townsfolk', 'outsider', 'minion', 'demon', 'travellers', 'fabled', 'loric'];
  const names = groups.flatMap((team) => {
    const html = renderToStaticMarkup(
      createElement(Info, {
        layout: 0,
        state: { group: 'characters', team, query: '' },
        script: TROUBLE_BREWING,
        origin: 'Night',
        back: ignore,
        change: ignore,
      }),
    );
    return Array.from(html.matchAll(/class="reference-role" aria-label="([^"]+)"/g), (m) =>
      m[1]!.replaceAll('&#x27;', "'").replaceAll('&amp;', '&'),
    );
  });
  expect(names.sort()).toEqual(CHARACTERS.map((c) => c.name).sort());
});
it('opens the full guide in one tap and separates the script from all seven categories', () => {
  for (let layout = 0; layout < 4; layout++) {
    const view = (state: React.ComponentProps<typeof Info>['state']) =>
      renderToStaticMarkup(
        createElement(Info, {
          layout,
          state,
          script: TROUBLE_BREWING,
          origin: 'Night',
          change: ignore,
          back: ignore,
        }),
      );
    const guide = view({ group: 'characters', query: 'knaves', role: 'knaves' });
    expect(guide).not.toContain('Full guide');
    expect(guide).toContain('How to run it');
    expect(guide).toContain('What to watch for');
    expect(guide).toContain('official wiki');
    const sheet = view({ group: 'script', query: '', scriptId: 'bad-moon-rising' });
    expect(sheet).toContain('Recommended Travellers');
    expect(sheet).toContain('Show abilities');
    expect(sheet).toContain('Choose script · Bad Moon Rising');
    expect(sheet).not.toContain('<select');
    const roleText = getCharacter('chef').ability;
    for (const group of ['script', 'characters']) {
      expect(view({ group, query: '' })).not.toContain(roleText);
      expect(view({ group, query: '', abilities: true })).toContain(roleText);
    }
    expect(sheet).toContain('Grandmother');
    expect(sheet).not.toContain('Washerwoman');
    const loric = view({ group: 'characters', team: 'loric', query: '' });
    for (const name of [
      'Townsfolk',
      'Outsiders',
      'Minions',
      'Demons',
      'Travellers',
      'Fabled',
      'Loric',
      'Knaves',
    ])
      expect(loric).toContain(name);
  }
});
it('lets Finn check himself and a second seat without disclosing roles on the choice screen', () => {
  const read = (pair: string[]) => nightReading('fortune', false, null, false, pair);
  expect(read([]).check).toBeNull();
  expect(read(['sam', 'sam']).check).toBeNull();
  expect(read(['sam', 'ghost']).check).toBeNull();
  expect(read(['maya', 'finn']).check?.yesNo?.truth).toBe(false);
  expect(read(['maya', 'ella']).check?.yesNo?.truth).toBe(true);
  expect(read(['maya', 'sam']).check?.yesNo?.truth).toBe(true);
  const view = renderToStaticMarkup(
    createElement(PickTwo, {
      players: read([]).circle,
      pair: ['maya', 'sam'],
      change: ignore,
      done: ignore,
    }),
  );
  expect(view).toContain('Confirm choices');
  expect(view).toContain('Storyteller');
  expect(view).toContain('Robin');
  expect(view).not.toMatch(/Empath|Imp|red herring|Knaves|poisoned|characters\//i);
});
