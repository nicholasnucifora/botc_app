import {
  TravellerPosition,
  TravellerSide,
  TravellerSummary,
} from '../ui/screens/day/TravellerSteps';
import { SpecialPopup } from './SpecialPopup';
import { duskWin } from '../engine/resolution/wins';
import { BluffVisit, SavantClues } from '../ui/screens/day/SavantClues';
import { DuskOutcome } from '../ui/screens/day/DuskOutcome';
import { bluffIdeas } from '../engine/day/savantBluff';
import { readSituations } from './sample';
import { InstallExample } from './InstallExample';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { it, expect } from 'vitest';
import { TROUBLE_BREWING } from '../data/scripts';
import { makeExample } from './bagExamples';
import { nightReading, vortoxSheet } from './situations';
import { cleared, reviewGroups, popupTable } from './popupExamples';
import { Resolution } from './DayActions';
import { OtherPass } from './NightTools';
import { proposeDayAction, type DayAction } from '../engine/day/actions';
import { Ruling } from '../ui/screens/day/Ruling';
import { toAction, type ActionStart } from '../ui/screens/day/dayActions';
import type { Answers } from '../engine/resolution/decisions';
import { preview } from '../ui/screens/day/dayActions';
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
import { players, nightStep, type Page } from './sample';
import { Toolbar } from './Controls';
import { previewLink, readPreviewLink } from './links';

const ignore = () => undefined;

it('previews installation without the real app controls or browser handoff', () => {
  const render = (id: string) =>
    renderToStaticMarkup(
      createElement(InstallExample, {
        site: 'https://example.org/',
        scene: readSituations(new URLSearchParams({ install: id })).install,
      }),
    );
  const apple = render('current');
  expect(apple).toMatch(
    /Safari.*install-diagram safari.*Share.*Add to Home Screen.*Open as Web App/,
  );
  expect(render('unknown')).toBe(apple);
  expect(render('menu')).toMatch(/Chrome.*install-diagram chrome.*Install and create shortcut/);
  expect(render('android')).toContain('Install The Grim Hour');
  for (const scene of ['messenger', 'androidMessenger']) {
    const html = render(scene);
    expect(html).toContain(scene === 'messenger' ? 'Open in Safari' : 'Open in Chrome');
    expect(html).toContain('Copy link');
    expect(html).not.toMatch(/<a\b|x-safari-https:|intent:|install-diagram/);
  }
  expect(apple).not.toMatch(/Test · App|Check for updates|works with no signal|at the bottom/);
});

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
  const params = new URLSearchParams({
    page: 'night',
    looks: 'ICAA',
    art: 'ember',
    session: 'next',
  });
  const link = new URL(previewLink('/preview/', params, 0, 'new-build'), 'https://example.org');
  expect(link.search).toBe('?release=new-build');
  const { initial, number } = readPreviewLink(link);
  expect(number).toBe(0);
  expect(initial.get('art')).toBe('ember');
  expect(initial.get('session')).toBe('next');
  expect(initial.get('looks')).toBe('ICAA');
});
it('keeps Home in Finished with both session states and puts the ability switch inside Info', () => {
  const controls = (page: Page) =>
    renderToStaticMarkup(
      createElement(Toolbar, {
        page,
        navigate: ignore,
        desktop: true,
        phone: 390,
        device: ignore,
        both: false,
        light: false,
        setTone: ignore,
        betweenGames: false,
        previewSession: ignore,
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
    /aria-label="Finished".*?>night<\/button>.*?>info<\/button>.*?>bag<\/button>.*?>day<\/button>.*?>home<\/button>/,
  );
  expect(night).not.toContain('aria-label="Maybe"');
  expect(night).toContain('Monk dead');
  expect(night).toContain('Poisoned');
  for (const page of ['night', 'popups', 'bag', 'day'] as const)
    expect(controls(page)).not.toContain('Layout preset');
  expect(controls('home')).not.toContain('Layout preset');
  expect(controls('info')).not.toContain('Layout preset');
  for (const page of ['bag', 'day', 'night', 'install'] as const)
    expect(controls(page)).toContain('Preview situation');
  expect(controls('install')).toMatch(
    /iPhone · Safari.*iPhone · Messenger.*Android · Install button.*Android · Chrome menu.*Android · Messenger/,
  );
  expect(controls('home')).not.toContain('Background');
  const home = controls('home');
  expect(home).toContain('Preview game state');
  expect(home).toContain('In progress');
  expect(home).toContain('Next session');
  expect(home).not.toContain('Skyline');
  expect(home).not.toContain('Midnight');
  expect(home).not.toMatch(/Cycle artwork|Cycle next game|Artwork|Keep ·/);
  expect(controls('bag')).not.toContain('Preview game state');
  expect(home).not.toMatch(/Raven|Auto ·|Keep ·/);
  expect(home).not.toMatch(/Clock face|All clocks|home-picker/);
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

it('uses the app’s Ruby logo with Vigil and Rose in both Home states', () => {
  const view = (playing: boolean) =>
    renderToStaticMarkup(
      createElement(Home, {
        host: ignore,
        opened: [TROUBLE_BREWING.id],
        inspect: ignore,
        abilities: [TROUBLE_BREWING.id],
        expand: ignore,
        saved: [],
        session: playing ? { script: TROUBLE_BREWING, stage: 'day', count: 10 } : null,
        resume: ignore,
        coming: players.map((p) => p.name),
        showPanel: ignore,
        query: null,
        search: ignore,
        added: 0,
        add: ignore,
      }),
    );
  const home = view(true);
  const next = view(false);
  expect(next).toContain('data-session="next"');
  expect(next).not.toContain('End game');
  expect(next).toContain('Next session');
  for (const state of [home, next]) expect(state).toContain('class="timepiece" src="/ruby.svg"');
  expect(next).toContain('data-art="Vigil"');
  expect(next).toContain('data-design="Rose"');
  expect(home).toContain('data-session="playing"');
  expect(home).toContain('<h1>The Grim Hour</h1>');
  expect(home).toMatch(/Resume.*class="end-sample">End game/);
  expect(home).toMatch(/class="session-scene".*?y="-768"/);
  expect(next).toMatch(/class="session-scene".*?y="-1152"/);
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
  expect(home).toContain('data-design="Rose"');
  expect(home).toContain('data-art="Vigil"');
  expect(home.indexOf('Next game')).toBeLessThan(home.indexOf('Scripts'));
  expect(home.match(/class="sheet-actions"/g)).toHaveLength(11);
  expect(home.match(/Prepare bag · /g)).toHaveLength(11);
  expect(home.indexOf('Sects &amp; Violets')).toBeLessThan(home.indexOf('Night Shift'));
  expect(home.indexOf('Night Shift')).toBeLessThan(home.indexOf('Changing Hands'));
  expect(home).not.toMatch(/\d+ characters/);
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
  scene: Situations['day'] = 'current',
  elapsed = 0,
  changes: import('../engine/model/events').GameEvent[] = [],
  high?: number,
) {
  return (
    renderToStaticMarkup(
      createElement(Day, {
        high,
        table: dayTable(scene, nominations, changes),
        record: ignore,
        width: 390,
        light: false,
        elapsed,
        share: ignore,
        info: ignore,
        undo: ignore,
        privateView,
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
  for (const nominations of [true, false]) {
    const hidden = day(false, nominations);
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
    const revealed = day(true, nominations);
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

it('centres the real seat artwork and keeps the shot ribbon over a red herring or poison', () => {
  for (const [scene, label] of [
    ['busy', 'Shot ready'],
    ['poisonedSlayer', 'Shot left'],
    ['spentSlayer', 'Spent'],
  ] as const) {
    const html = day(true, false, scene);
    const felix = html
      .split('<button')
      .find((part) => part.includes('Felix Slayer'))
      ?.split('</button>')[0];
    expect(felix).toContain('<span class="medal"><span class="token"');
    expect(felix).toContain('alt="Fortune Teller"');
    expect(felix).toContain('class="seat-mark slayer"');
    expect(felix).toContain('>' + label + '<');
    expect(felix?.match(/class="seat-mark /g)).toHaveLength(1);
    if (scene !== 'busy') {
      expect(felix).toContain('alt="Poisoner"');
      expect(felix).toContain('data-poison="true"');
    }
    expect(day(false, false, scene)).not.toMatch(
      /mini-mark|Shot ready|Shot left|Poisoned|Red herring|characters\//,
    );
  }
});
it('keeps the core sheet when a game uses the Vortox variant', () => {
  const html = renderToStaticMarkup(
    createElement(Info, {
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
  const shown = day(true, true, 'virgin');
  expect(shown).toContain('Virgin nominated');
  expect(day(false, true, 'virgin')).not.toMatch(/Unused|Virgin nominated/);
});
it('keeps a Virgin’s first nomination on the ribbon and a daytime red herring on the rim', () => {
  const withHerring = (playerId: string) =>
    day(true, true, 'busy', 0, [{ type: 'RedHerringSet', playerId }]);
  const virgin = withHerring('isla').split('Isla Virgin')[1]?.split('</button>')[0];
  expect(virgin).toContain('class="seat-mark virgin"');
  expect(virgin).toContain('alt="Fortune Teller"');
  const empath = withHerring('maya').split('Maya Empath')[1]?.split('</button>')[0];
  expect(empath).toContain('alt="Fortune Teller"');
  expect(empath).not.toContain('class="seat-mark');
});
it('keeps a handback neutral', () => {
  const view = renderToStaticMarkup(createElement(PassBack, { finish: ignore }));
  expect(view).toContain('Hand back to the Storyteller');
  expect(view).not.toMatch(/Robin|Choices locked|return-seal/);
});
it('connects the private Virgin reminder to the first nomination only', () => {
  const discussion = day(true, false, 'busy');
  expect(discussion).toContain('Unused');
  expect(discussion).not.toContain('Virgin nominated');
  const nom = day(true, true, 'busy');
  expect(nom).not.toContain('Back to discussion');
  expect(nom.slice(nom.indexOf('Things to watch'), nom.indexOf('Day actions'))).toContain(
    'Virgin nominated',
  );
  expect(day(false, true, 'busy')).not.toMatch(/Virgin|Unused/);
  expect(nom.slice(nom.indexOf('Day actions'))).not.toMatch(
    /Slayer shot|Virgin nominated|Doomsayer called|Duchess visitors/,
  );
  expect(dayTable('busy', true).notices.map((n) => n.act?.label)).toContain(
    'Someone called the Doomsayer',
  );
  expect(dayTable('busy', true).notices.map((n) => n.mark?.label)).toContain('Hide for this game');
});
it('keeps optional daytime tools private and shows script-specific voting controls', () => {
  const town = day(false, false, 'violets');
  expect(town).toContain('Juggler guesses');
  expect(town).not.toMatch(/Demon voted|Minion nominated|Day actions|Savant visit|Execution/);
  expect(day(true, false, 'violets')).toContain('Savant visit');
  const vote = day(true, true, 'violets');
  for (const label of [
    'Timed nomination',
    'Demon voted',
    'Minion nominated',
    'Execution',
    'End the day',
  ])
    expect(vote).toContain(label);
  expect(vote).not.toContain('Record nomination');
  expect(vote).toContain('Edit highest vote total');
  expect(day(true, true)).not.toContain('Record nomination');
  expect(day(true, false, 'moon')).toContain('Gossip was true');
  const busy = day(true, false, 'busy');
  for (const label of [
    'Day actions',
    'Someone died',
    'Someone left',
    'Add Traveller',
    'Record visitors',
    'Slayer shot',
    'Broke silence',
    'more reminders',
    'Private goal',
    'Call Fiddler',
  ])
    expect(busy).toContain(label);
});
it('makes room on both sides of the grimoire when a Traveller joins', () => {
  for (const privateView of [false, true]) {
    expect(
      day(privateView, false, 'current', 0, [
        { type: 'PlayerSeated', playerId: 'ivy', name: 'Ivy', seatIndex: 2 },
        { type: 'CharacterAssigned', playerId: 'ivy', characterId: 'judge' },
        { type: 'TravellerAlignmentSet', playerId: 'ivy', alignment: 'good' },
      ]),
    ).toContain('data-crowded="true"');
    expect(day(privateView, false)).not.toContain('data-crowded');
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
  for (const scene of ['current', 'baron', 'fortune', 'small'] as const) {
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
    if (scene === 'baron') {
      expect(view).not.toContain('Random · Sentinel');
      expect(view.slice(view.indexOf('In the bag'))).toContain('Remove Sentinel');
    }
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
  expect(day(true, false, 'final')).not.toContain('Things to watch');
  const end = day(true, true, 'final');
  expect(end).toContain('the game ends and good wins');
  expect(end).toContain('the game ends and evil wins');
  expect(end).toContain('impact ends good-win">the game ends and good wins');
  expect(end).toContain('impact ends">the game ends and evil wins');
  expect(day(true, false, 'heir')).toContain('impact continues');
  expect(day(false, true, 'final')).not.toContain('good wins');
  expect(day(false, false, 'busy')).not.toContain('Red herring');
  expect(day(true, false, 'busy')).toContain('Red herring');
});
it('keeps the Buddhist cue inside the clock and the rule tray private', () => {
  for (const visible of [true, false]) {
    const before = day(visible, false, 'buddhist', 119);
    const after = day(visible, false, 'buddhist', 120);
    expect(before).toMatch(/class="dial".*?Veterans listen.*?0:01.*?Tap to start/);
    expect(after).toContain('Everyone may speak');
    expect(after).not.toContain('public-cue');
    expect(after.includes('class="rule-tray"')).toBe(visible);
    expect(day(visible, true, 'buddhist', 120)).not.toContain('Everyone may speak');
  }
});
it('lists all official characters in the seven team indexes', () => {
  const groups = ['townsfolk', 'outsider', 'minion', 'demon', 'travellers', 'fabled', 'loric'];
  const names = groups.flatMap((team) => {
    const html = renderToStaticMarkup(
      createElement(Info, {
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
  const view = (state: React.ComponentProps<typeof Info>['state']) =>
    renderToStaticMarkup(
      createElement(Info, {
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

it('keeps reviewed pop-ups separate and gives every day action a usable example', () => {
  const pending = reviewGroups.flatMap((g) => g.examples);
  const all = [...pending, ...cleared];
  expect(new Set(all.map((x) => x.label)).size).toBe(all.length);
  expect(cleared.some((item) => item.tool === 'join')).toBe(true);
  for (const label of [
    'Virgin nominated',
    'Add Traveller',
    'Doomsayer call',
    'Matron swaps',
    'Gnome kill',
    'Savant visit',
    'Scapegoat replacement',
    'Fool survives execution',
    'Mayor at final three',
  ]) {
    expect(cleared.some((item) => item.label === label)).toBe(true);
    expect(pending.some((item) => item.label === label)).toBe(false);
  }
  const seen = new Set<string>();
  for (const item of all) {
    const tool = item.tool;
    if (item.tool === 'special') continue;
    const { state, seats } = popupTable(item);
    if (typeof tool === 'string' || tool.kind === 'matron') continue;
    seen.add(tool.kind);
    const targets = tool.playerId ? [tool.playerId] : seats.map((p) => p.id);
    expect(
      targets.some((id) => !preview(state, tool, id).blocked),
      item.label,
    ).toBe(true);
  }
  expect(cleared).toHaveLength(29);
  expect(cleared.map((x) => x.label)).toContain('Virgin with Ventriloquist');
  expect(pending.map((x) => x.label)).toEqual(
    expect.arrayContaining([
      'Angel protection',
      'Revolutionary pair',
      'Gnome’s amigo',
      'New character',
    ]),
  );
  const witch = dayTable('violets', true).notices.find((n) => n.act?.kind === 'witch')?.act;
  expect(witch).toBeDefined();
  if (witch) seen.add(witch.kind);
  const expected: Record<DayAction['kind'], true> = {
    slayer: true,
    virgin: true,
    judge: true,
    doomsayer: true,
    gnome: true,
    witch: true,
    gangster: true,
    cacklejack: true,
    beggar: true,
    exile: true,
    execute: true,
    death: true,
    leave: true,
    klutz: true,
    moonchild: true,
    gunslinger: true,
  };
  expect(seen).toEqual(new Set(Object.keys(expected)));
});
it('opens the follow-up cases with real choices on isolated sample tables', () => {
  const prompts = {
    protection: 'Who is protected?',
    pair: 'Who draws first?',
    hosts: 'Who will run the game with Robin?',
    favourite: 'Which good character',
    amigo: 'Ivy’s amigo',
    angel: 'Who was responsible?',
    registration: 'Who registers differently?',
    librarian: 'Who broke silence?',
    character: 'Who changes character tonight?',
  };
  const all = [...cleared, ...reviewGroups.flatMap((g) => g.examples)];
  const opened = [];
  for (const item of all) {
    if (item.tool !== 'special') continue;
    const html = renderToStaticMarkup(
      createElement(SpecialPopup, { sample: item.sample, done: ignore }),
    );
    expect(html, item.label).toContain(prompts[item.sample]);
    expect(html, item.label).toContain('<button');
    expect(html, item.label).not.toContain('undefined');
    opened.push(item.sample);
  }
  expect(opened.sort()).toEqual(Object.keys(prompts).sort());
});
it('keeps the Traveller seat, private team and announcement separate', () => {
  const step = (between: string | null) =>
    renderToStaticMarkup(
      createElement(TravellerPosition, {
        name: 'Ivy',
        between,
        reset: ignore,
        confirm: ignore,
        children: null,
      }),
    );
  expect(step(null)).not.toContain('Confirm seat');
  expect(step('Robin and Maya')).toContain('Ivy sits between Robin and Maya.');
  expect(step('Sam and Robin')).toContain('Confirm seat');
  const side = renderToStaticMarkup(
    createElement(TravellerSide, { name: 'Ivy', choose: ignore, back: ignore }),
  );
  expect(side).toContain('Change seat');
  expect(side).toContain('Choose Ivy’s team privately.');
  const summary = (hidden: boolean) =>
    renderToStaticMarkup(
      createElement(TravellerSummary, { name: 'Ivy', role: 'judge', alignment: 'evil', hidden }),
    );
  expect(summary(false)).toContain('Announce Ivy as the Judge');
  expect(summary(true)).toContain('without revealing their character or team');
  expect(summary(true)).not.toContain('Announce Ivy as the Judge');
});
it('shows a joining Traveller only their team and character, plus the Demon if evil', () => {
  for (const alignment of ['good', 'evil'] as const) {
    const html = renderToStaticMarkup(
      createElement(OtherPass, {
        width: 390,
        close: ignore,
        hand: { kind: 'arrival', role: 'judge', alignment, demon: 'Ella', done: ignore },
      }),
    );
    expect(html).toContain('Judge');
    expect(html.includes('Ella')).toBe(alignment === 'evil');
    expect(html).not.toMatch(/Robin|Theo|Day actions|Minions|Grimoire/);
  }
});
it('keeps the vote circle highlights independent of hands and marks self-nominations', () => {
  const players = dayTable('violets', true).seats.map((p) => ({ ...p, alive: !p.dead }));
  const html = renderToStaticMarkup(
    createElement(ChoiceCircle, {
      players,
      picked: ['ella', 'sam'],
      choose: ignore,
      marks: [
        { id: 'ella', label: 'Nominator', kind: 'by' },
        { id: 'sam', label: 'Nominee', kind: 'target' },
      ],
    }),
  );
  expect(html).toContain('data-mark="by"');
  expect(html).toContain('data-mark="target"');
  expect(html.match(/aria-pressed="true"/g)).toHaveLength(2);
  expect(
    renderToStaticMarkup(
      createElement(ChoiceCircle, {
        players,
        choose: ignore,
        marks: [{ id: 'ella', label: 'Self-nomination', kind: 'both' }],
      }),
    ),
  ).toContain('data-mark="both"');
});
it('offers each private reminder action once and leaves general controls available', () => {
  for (const [id, nominations, label] of [
    ['cacklejack', false, 'Mark “Not Me”'],
    ['beggar', false, 'Give vote token'],
    ['matron', false, 'Hand phone to Matron'],
    ['gunslinger', true, 'Gunslinger shot'],
    ['judge', true, 'Judge rules on a vote'],
  ] as const) {
    const changes: import('../engine/model/events').GameEvent[] = [
      { type: 'PlayerSeated', playerId: 'ivy', name: 'Ivy', seatIndex: 1 },
      { type: 'CharacterAssigned', playerId: 'ivy', characterId: id },
      { type: 'TravellerAlignmentSet', playerId: 'ivy', alignment: 'good' },
    ];
    const html = day(true, nominations, 'current', 0, changes);
    expect(html.split(label).length, id).toBe(2);
    if (id === 'judge') expect(html).not.toContain('Judge blocks execution');
    expect(html).toContain('Someone died');
    expect(day(false, nominations, 'current', 0, changes)).not.toContain(label);
  }
});
it('offers two independent Savant clues with a held confirmation and optional bluff help', () => {
  const html = renderToStaticMarkup(
    createElement(SavantClues, {
      person: 'Maya',
      lines: [
        { truth: true, text: 'One' },
        { truth: false, text: 'Two' },
      ],
      next: () => {},
      finish: () => {},
      children: null,
    }),
  );
  expect(html).toContain('Next idea for statement 1');
  expect(html).toContain('Next idea for statement 2');
  expect(html).toContain('Told Maya in person (press and hold)');
  const bluff = renderToStaticMarkup(
    createElement(BluffVisit, { person: 'Sam', names: ['Sam', 'Maya'], close: () => {} }),
  );
  expect(bluff).toContain('They asked for bluff ideas');
  expect(bluff).not.toContain('clue-slot');
});
it('shows the Mayor result before the Storyteller confirms it', () => {
  const item = cleared.find((t) => t.label === 'Mayor at final three')!;
  if (item.tool === 'special') throw Error(item.label);
  const { state, day } = popupTable(item);
  const html = renderToStaticMarkup(
    createElement(DuskOutcome, { win: duskWin(state, day), day, confirm: () => {} }),
  );
  expect(html).toContain('Mayor');
  expect(html).toContain('Confirm · good wins');
});
it('only names people present when inventing a pair of bluff statements', () => {
  for (const names of [[], ['Maya', 'Finn', 'Theo', 'Jade', 'Ella']]) {
    const ideas = bluffIdeas(names);
    expect(ideas.length).toBeGreaterThanOrEqual(2);
    expect(ideas.join(' ')).not.toContain('undefined');
  }
});

it('uses only a high and a separate timer in nominations, respecting Voudon and private flags', () => {
  const marked = day(true, true, 'violets', 0, [], 6);
  expect(marked).toContain('7 to lead');
  expect(marked).toContain('6 to tie');
  expect(marked).not.toContain('Edit nomination timer');
  expect(marked).toContain('Add 30 seconds to nominations');
  expect(marked).toContain('Remove 30 seconds from nominations');
  expect(marked).toContain('Demon voted');
  expect(marked).toContain('Minion nominated');
  expect(marked).not.toContain('Record nomination');
  expect(day(false, true, 'violets', 0, [], 6)).not.toMatch(/Demon voted|Minion nominated/);
  expect(day(true, true, 'voudon', 0, [], 6)).not.toMatch(/Edit highest vote total|to lead/);
  expect(day(true, false)).not.toMatch(/Edit highest vote total|Edit nomination timer/);
});
it('distinguishes a safe Virgin nomination, spending the ability and an execution', () => {
  const ruling = (playerId: string) =>
    renderToStaticMarkup(
      createElement(Resolution, {
        state: dayTable('virgin', true).state,
        record: ignore,
        start: { kind: 'virgin', actorId: 'isla', playerId },
      }),
    );
  expect(ruling('jade')).toMatch(/outcome survives">nothing happens/i);
  expect(ruling('jade')).toContain('class="face"');
  expect(ruling('jade')).not.toMatch(/outcome [^"]+">[^<]*(Butler|Carry on)/);
  expect(ruling('jade')).not.toContain('ability is used up');
  expect(ruling('jade')).toContain('<p>Carry on with the vote as normal.</p>');
  expect(ruling('isla')).toContain('Go to night');
  expect(ruling('maya')).toContain('outcome loss');
  expect(ruling('maya')).not.toContain('is executed immediately');
});
it("keeps the Zenomancer's handoff to just the player's own message", () => {
  for (const clue of [false, true]) {
    const html = renderToStaticMarkup(
      createElement(OtherPass, {
        width: 390,
        close: ignore,
        hand: { kind: 'goal', clue, text: 'Private words', done: ignore },
      }),
    );
    expect(html).toContain(clue ? 'Your clue' : 'Your private goal');
    expect(html).toContain('Private words');
    expect(html).not.toMatch(/Zenomancer|Minions|Grimoire|Robin|Day actions/);
  }
});

it('marks the nominee, the Gnome and the amigo without ruling out self-nominations', () => {
  const circle = (name: string) => {
    const example = cleared.find((x) => x.label === name)!;
    if (typeof example.tool === 'string' || example.tool.kind === 'matron') throw Error(name);
    return renderToStaticMarkup(
      createElement(Resolution, {
        state: popupTable(example).state,
        record: ignore,
        start: example.tool,
      }),
    );
  };
  const nominee = circle('Virgin nominated').match(/<button[^>]*aria-label="Isla"[^>]*>/)?.[0];
  expect(nominee).toContain('data-mark="target"');
  expect(nominee).not.toContain('disabled');
  expect(circle('Virgin nominated')).toMatch(/aria-live="polite".*Who nominated.*Isla/);
  for (const [example, roles] of [
    ['Virgin nominated', ['Virgin']],
    ['Gnome kill', ['Gnome', 'Amigo']],
    ['Doomsayer call', ['Spy', 'Recluse']],
  ] as const) {
    const html = circle(example);
    for (const role of roles) expect(html).toContain('class="pick-ribbon">' + role + '</span>');
    expect(html).not.toMatch(/<i>[VAG?]<\/i>|<b>\?<\/b>/);
  }
  expect(circle('Gnome kill')).toMatch(/aria-live="polite".*Who nominated.*Maya/);
  expect(circle('Gnome kill')).toContain('aria-description="Amigo"');
  expect(circle('Doomsayer call')).toContain('Spy');
  expect(circle('Doomsayer call')).toContain('Recluse');
});
it('only directs the group to night after the last execution, even if the nominee lives', () => {
  const result = (name: string, player: string, answers: Answers) => {
    const item = [...cleared, ...reviewGroups.flatMap((g) => g.examples)].find(
      (e) => e.label === name,
    )!;
    if (item.tool === 'special') throw Error(item.label);
    const state = popupTable(item).state;
    const start = item.tool as ActionStart;
    const proposal = proposeDayAction(state, toAction(start, player), answers, () => 'unique');
    return renderToStaticMarkup(createElement(Ruling, { state, start, proposal, answers }));
  };
  const vent = 'Virgin with Ventriloquist';
  expect(result(vent, 'maya', {})).not.toContain('Go to night');
  const saved = result(vent, 'maya', { ventriloquist: 'save' });
  expect(saved).toContain('Go to night');
  expect(saved).toContain('outcome survives');
  expect(saved).not.toContain('executed immediately');
  expect(result('Execution', 'sam', {})).not.toContain('Go to night');
  expect(result('Slayer shot', 'ella', {})).not.toMatch(/told tonight|used up/);
  for (const verdict of ['pass', 'fail']) {
    const ruling = result('Judge ruling', 'sam', { verdict });
    expect(ruling).toContain('ability is spent');
    expect(ruling.includes('Go to night')).toBe(verdict === 'pass');
  }
});
it('offers every gap including the two beside the Storyteller', () => {
  const players = [
    { id: 'a', name: 'Alex', alive: false },
    { id: 'b', name: 'Blair', alive: true },
  ];
  const view = renderToStaticMarkup(
    createElement(ChoiceCircle, { players, gaps: ignore, choose: ignore }),
  );
  for (const adjacent of ['Robin and Alex', 'Alex and Blair', 'Blair and Robin'])
    expect(view).toContain('Between ' + adjacent);
});
