import { proposeDayAction, dayActors } from '../../day/actions';
import { gnomeOpportunity } from '../../day/gnome';
import { bishopOwed } from '../../day/nominations';
import { dayNotices } from '../../day/notices';
import { noteText } from '../../day/note';
import { duskWin } from '../../resolution/wins';
import { choiceDecisions, resolveChoice } from '../../night/choice';
import { washerwomanRules } from './washerwoman';
import { suggestOneOfTwo } from './oneOfTwo';
import { resolveDemonKill } from '../../resolution/demonKill';
import { it, expect, describe } from 'vitest';
import { TROUBLE_BREWING as tb } from '../../../data/scripts';
import { apply, buildGame, until, type SeatSpec } from '../../testing/builders';
import { newId, die, extra, mark, change } from '../../testing/snv';
import { validateSetup } from '../../setup/validate';
import { nightContext, statusNotices } from '../../night/brief';
import { buildNightPlan } from '../../night/plan';
import type { GameEvent } from '../../model/events';
import type { GameState } from '../../model/state';
import { characterModule } from '../registry';
const n1 = until({ kind: 'night', night: 1 });
const n2: GameEvent = { type: 'NightStarted', night: 2 };
const ctx = (s: GameState, id = 'ann') =>
  nightContext(s, s.phase.kind === 'night' ? s.phase.night : 1, s.players[id]!, newId);
const marks = (id: string) => mark(id, 'Sober & Healthy');
const poison = (id: string) => mark(id, 'Poisoned', 'poisoner');
const start = (roles: string[], ...events: GameEvent[]) =>
  buildGame(
    roles.map((r, i): SeatSpec => [['Ann', 'Ben', 'Cat', 'Dan', 'Eve', 'Fin', 'Gus'][i]!, r]),
    [...n1, ...events],
  );
const clue = (role: string, shown: string | null, playerIds: string[] = []): GameEvent => ({
  type: 'StartingInfoSet',
  characterId: role,
  shownCharacterId: shown,
  playerIds,
});
const issues = (s: GameState) =>
  validateSetup(s, tb).filter((i) => i.topic === s.players.ann!.characterId);
const invalid = (s: GameState) => issues(s).some((i) => i.severity === 'error');

describe('Chef registrations are per neighbouring pair', () => {
  for (const middle of ['recluse', 'spy'])
    it('can count just one side of a ' + middle, () => {
      const s = start(['chef', 'imp', middle, 'poisoner', 'empath']);
      const chef = characterModule('chef').night;
      if (chef?.kind !== 'number') throw Error('missing Chef');
      const a = chef.answer(ctx(s));
      expect(a.truth).toBe(middle === 'spy' ? 2 : 0);
      expect(a.options.map((o) => o.value).sort()).toEqual([1, middle === 'spy' ? 0 : 2].sort());
      expect(a.options.find((o) => o.value === 1)?.reason).toContain('Cat');
      for (const state of [apply(s, poison('cat')), apply(s, marks('ann'))])
        expect(chef.answer(ctx(state)).options).toEqual([]);
    });
});
describe('Starting pairs', () => {
  const zero = clue('librarian', null);
  it('permits zero only if every Outsider can register away, unless the Barista requires truth', () => {
    const s = start(['librarian', 'recluse', 'imp', 'spy', 'chef'], zero);
    expect(invalid(s)).toBe(false);
    expect(issues(s).some((i) => i.severity === 'warning' && i.message.includes('Ben'))).toBe(true);
    expect(invalid(apply(s, poison('ben')))).toBe(true);
    expect(invalid(apply(s, marks('ann')))).toBe(true);
    expect(invalid(start(['librarian', 'recluse', 'imp', 'spy', 'saint'], zero))).toBe(true);
  });
  it.each([
    ['washerwoman', 'spy', 'mayor'],
    ['investigator', 'recluse', 'baron'],
    ['librarian', 'spy', 'saint'],
  ])('%s checks the source’s health and Barista truth', (role, target, shown) => {
    const s = start([role, target, 'chef', 'imp', 'poisoner'], clue(role, shown, ['ben', 'cat']));
    expect(invalid(s)).toBe(false);
    expect(invalid(apply(s, poison('ben')))).toBe(true);
    expect(invalid(apply(s, marks('ann')))).toBe(true);
    expect(invalid(apply(s, poison('ann'), poison('ben')))).toBe(false);
  });
  it.each([
    ['washerwoman', 'chef', 'mayor'],
    ['librarian', 'saint', 'butler'],
    ['investigator', 'poisoner', 'baron'],
  ])(
    'a Vortox forces a false %s pair even if poisoned, unless the Barista overrides it',
    (role, right, wrong) => {
      const s = start(
        [role, right, 'empath', 'vortox', 'slayer'],
        clue(role, right, ['ben', 'cat']),
      );
      expect(invalid(s)).toBe(true);
      expect(invalid(apply(s, poison('ann')))).toBe(true);
      expect(invalid(apply(s, clue(role, wrong, ['ben', 'cat'])))).toBe(false);
      expect(invalid(apply(s, marks('ann')))).toBe(false);
    },
  );
});
const execution = (playerId: string): GameEvent => ({ type: 'Executed', playerId });
const night = (...events: GameEvent[]) =>
  buildGame(
    [
      ['Ann', 'undertaker'],
      ['Ben', 'empath'],
      ['Cat', 'spy'],
      ['Dan', 'imp'],
      ['Eve', 'soldier'],
      ['Fin', 'butcher', 'good'],
      ['Gus', 'bonecollector', 'good'],
    ],
    [...until({ kind: 'day', day: 1 }), ...events, n2],
  );
const undertaker = characterModule('undertaker').night;
const wakes = (s: GameState) =>
  buildNightPlan(s, tb, 2).some((t) => t.characterId === 'undertaker');
describe('Undertaker checks all execution deaths', () => {
  it('uses the second death when the first execution hit a corpse', () => {
    const s = night(die('ben'), execution('ben'), execution('cat'));
    expect(wakes(s)).toBe(true);
    if (undertaker?.kind !== 'character') throw Error();
    expect(undertaker.answer(ctx(s)).truth).toBe('spy');
    expect(wakes(night(die('ben'), execution('ben'), { type: 'Exiled', playerId: 'fin' }))).toBe(
      false,
    );
  });
  it('asks which execution to read and applies registration to only that player', () => {
    const s = night(execution('ben'), execution('cat'));
    if (undertaker?.kind !== 'character') throw Error();
    expect(undertaker.subject(ctx(s))).toBeNull();
    expect(undertaker.answer(ctx(s)).truth).toBeNull();
    expect(undertaker.subjects?.(ctx(s))).toEqual(['ben', 'cat']);
    expect(undertaker.answer({ ...ctx(s), subjectId: 'cat' }).truth).toBe('spy');
    expect(undertaker.answer({ ...ctx(s), subjectId: 'cat' }).options.length).toBeGreaterThan(0);
    expect(undertaker.answer({ ...ctx(s), subjectId: 'ben' })).toEqual({
      truth: 'empath',
      options: [],
    });
    expect(undertaker.subject({ ...ctx(s), subjectId: 'dan' })).toBeNull();
  });
  it('remembers the executed character across a later change', () => {
    const s = night(execution('ben'), change('ben', 'butler'));
    if (undertaker?.kind !== 'character') throw Error();
    expect(undertaker.answer(ctx(s)).truth).toBe('empath');
  });
  it('reads a Zombuul when it first appears to die by execution, never twice', () => {
    const first: GameEvent = { type: 'PlayerSeemedToDie', playerId: 'ben', cause: 'execution' };
    const seats: SeatSpec[] = [
      ['Ann', 'undertaker'],
      ['Ben', 'zombuul'],
      ['Cat', 'mastermind'],
      ['Dan', 'chef'],
      ['Eve', 'mayor'],
    ];
    const before = day(seats, { type: 'Executed', playerId: 'ben', survived: true }, first);
    const s = apply(before, n2);
    expect(wakes(s)).toBe(true);
    if (undertaker?.kind !== 'character') throw Error();
    expect(undertaker.answer(ctx(s)).truth).toBe('zombuul');
    const later = apply(s, { type: 'DawnReached', night: 2 }, execution('ben'), {
      type: 'NightStarted',
      night: 3,
    });
    expect(buildNightPlan(later, tb, 3).some((t) => t.characterId === 'undertaker')).toBe(false);
  });
  it('can be restored by a Bone Collector', () => {
    const s = night(die('ann'), execution('ben'));
    expect(wakes(s)).toBe(false);
    const back = apply(s, mark('ann', 'Has Ability', 'bonecollector', 'gus'));
    expect(wakes(back)).toBe(true);
    expect(wakes(apply(back, die('gus')))).toBe(false);
  });
});
const day = (seats: SeatSpec[], ...events: GameEvent[]) =>
  buildGame(seats, [...until({ kind: 'day', day: 1 }), { type: 'NominationsOpened' }, ...events]);
const notes = (s: GameState, id: string) =>
  dayNotices(s)
    .filter((n) => n.characterId === id)
    .map((n) => noteText(n.parts, s))
    .join(' ');
describe('Trouble Brewing by day', () => {
  const mayorSeats: SeatSpec[] = [
    ['Ann', 'mayor'],
    ['Ben', 'chef'],
    ['Cat', 'imp'],
  ];
  it('awards the win to the current Mayor’s team and warns of the correct winner', () => {
    const s = day(mayorSeats, {
      type: 'AlignmentChanged',
      playerId: 'ann',
      alignment: 'evil',
      cause: 'goon',
    });
    expect(duskWin(s, 1)?.winner).toBe('evil');
    expect(notes(s, 'mayor')).toMatch(/evil wins/i);
    expect(duskWin(apply(s, poison('ann')), 1)).toBeNull();
  });
  it('restores the dead Mayor for the Bone Collector and counts living Travellers', () => {
    const s = day(
      [...mayorSeats, ['Dan', 'empath'], ['Eve', 'bonecollector', 'good']],
      die('ann'),
      mark('ann', 'Has Ability', 'bonecollector', 'eve'),
    );
    expect(duskWin(s, 1)).toBeNull();
    const three = apply(s, die('ben'));
    expect(duskWin(three, 1)?.winner).toBe('good');
    expect(duskWin(apply(three, poison('eve')), 1)).toBeNull();
    expect(duskWin(apply(three, execution('ann')), 1)).toBeNull();
  });
  it('breaks a simultaneous Mayor and Vortox win in favour of good', () => {
    const s = day(
      [
        ['Ann', 'mayor'],
        ['Ben', 'chef'],
        ['Cat', 'vortox'],
      ],
      extra('bootlegger'),
    );
    expect(duskWin(s, 1)?.winner).toBe('good');
    expect(notes(s, 'mayor')).toMatch(/Good wins the tie/);
    expect(notes(s, 'vortox')).not.toMatch(/nobody is executed.*evil wins/i);
    expect(duskWin(apply(s, poison('ann')), 1)?.winner).toBe('evil');
  });
  const virgin = { kind: 'virgin', virginId: 'ann', nominatorId: 'ben' } as const;
  const setup: SeatSpec[] = [
    ['Ann', 'virgin'],
    ['Ben', 'chef'],
    ['Cat', 'imp'],
    ['Dan', 'saint'],
    ['Eve', 'monk'],
    ['Fin', 'bishop', 'good'],
  ];
  it('consumes the Virgin when the Storyteller nominates, without executing a stand-in', () => {
    const s = day(setup);
    const result = proposeDayAction(s, virgin, {}, newId);
    expect(result.events).toContainEqual(
      expect.objectContaining({ type: 'VirginNominated', byStoryteller: true }),
    );
    expect(dayActors(apply(s, ...result.events)).virgins).toEqual([]);
    expect(result.events.some((e) => e.type === 'Executed')).toBe(false);
    expect(notes(s, 'virgin')).toMatch(/Storyteller/);
    expect(
      proposeDayAction(apply(s, poison('fin')), virgin, {}, newId).events.some(
        (e) => e.type === 'Executed',
      ),
    ).toBe(true);
  });
  it('keeps execution warnings for a Butcher and uses the Butcher as the second nominator', () => {
    const s = day([...setup, ['Gus', 'butcher', 'evil']], execution('eve'));
    expect(notes(s, 'saint')).toContain('Dan');
    expect(notes(s, 'imp')).toContain('Cat');
    expect(notes(s, 'virgin')).toContain('Gus');
    expect(notes(s, 'bishop')).toBe('');
    const result = proposeDayAction(s, virgin, {}, newId);
    expect(result.events).toContainEqual(
      expect.objectContaining({ type: 'VirginNominated', nominatorId: 'gus' }),
    );
    expect(result.events.some((e) => e.type === 'Executed')).toBe(false);
    expect(notes(apply(s, execution('ben')), 'saint')).toBe('');
  });
});
it('only wakes a Ravenkeeper who had that role at death, even if impaired', () => {
  const s = start(
    ['chef', 'mayor', 'imp', 'ravenkeeper', 'monk'],
    { type: 'DawnReached', night: 1 },
    n2,
  );
  const awake = (s: GameState, id: string) =>
    buildNightPlan(s, tb, 2).some(
      (t) => t.kind === 'character' && t.characterId === 'ravenkeeper' && t.actorIds.includes(id),
    );
  expect(awake(apply(s, poison('dan'), die('dan')), 'dan')).toBe(true);
  expect(
    awake(apply(s, die('ann'), change('dan', 'chef'), change('ann', 'ravenkeeper')), 'ann'),
  ).toBe(false);
  expect(
    awake(apply(s, change('dan', 'chef'), change('ann', 'ravenkeeper'), die('ann')), 'ann'),
  ).toBe(true);
});
describe('Good players and public Travellers', () => {
  it('avoids suggesting a publicly obvious wrong half and handles a table of two', () => {
    const s = buildGame(
      [
        ['Ann', 'washerwoman'],
        ['Ben', 'chef'],
        ['Cat', 'imp'],
        ['Dan', 'barista', 'good'],
      ],
      n1,
    );
    expect(suggestOneOfTwo(s, washerwomanRules, undefined, () => 0.99)?.playerIds).not.toContain(
      'dan',
    );
    expect(suggestOneOfTwo(start(['washerwoman', 'chef']), washerwomanRules)).toBeNull();
  });
  it('allows an Apprentice with a working Spy ability to register without contradicting the hint', () => {
    const s = buildGame(
      [
        ['Ann', 'washerwoman'],
        ['Ben', 'apprentice', 'evil'],
        ['Cat', 'imp'],
        ['Dan', 'chef'],
      ],
      [
        ...n1,
        { type: 'AbilityGained', playerId: 'ben', characterId: 'spy', cause: 'apprentice' },
        clue('washerwoman', 'mayor', ['ben', 'cat']),
      ],
    );
    expect(invalid(s)).toBe(false);
    expect(issues(s).some((i) => i.message.includes("can't be the Mayor"))).toBe(false);
  });
  it.each(['philosopher', 'pithag'])(
    '%s asks the host for a red herring when introducing a Fortune Teller',
    (role) => {
      const s = buildGame(
        [
          ['Ann', role],
          ['Ben', 'chef'],
          ['Cat', 'imp'],
          ['Dan', 'butler'],
          ['Eve', 'barista', 'good'],
        ],
        until({ kind: 'night', night: 2 }),
      );
      const act = characterModule(role).night;
      if (act?.kind !== 'choose') throw Error();
      const picks = role === 'pithag' ? ['ben'] : [];
      const asks = (state: GameState) =>
        choiceDecisions(ctx(state), act, picks, {}, 'fortuneteller');
      expect(asks(s)[0]?.options.map((o) => o.value)).toEqual(
        role === 'pithag' ? ['ben', 'dan', 'eve'] : ['ann', 'ben', 'dan', 'eve'],
      );
      const use = (state: GameState) =>
        apply(
          state,
          ...resolveChoice(ctx(state), act, picks, { redherring: 'eve' }, 'fortuneteller').events,
        );
      const live = use(s);
      expect(live.redHerringId).toBe('eve');
      const existing = apply(s, { type: 'RedHerringSet', playerId: 'dan' });
      expect(asks(existing)).toEqual([]);
      expect(use(existing).redHerringId).toBe('dan');
      const bad = apply(s, poison('ann'));
      expect(asks(bad)).toEqual([]);
      expect(use(bad).redHerringId).toBeNull();
    },
  );
});
describe('Protection goes before a death trigger', () => {
  const turn = (...events: GameEvent[]) =>
    buildGame(
      [
        ['Ann', 'imp'],
        ['Ben', 'mayor'],
        ['Cat', 'scarletwoman'],
        ['Dan', 'innkeeper'],
        ['Eve', 'monk'],
        ['Fin', 'poisoner'],
      ],
      [...until({ kind: 'night', night: 2 }), ...events],
    );
  const hit = (s: GameState, target: string) => resolveDemonKill(s, 'ann', target, {}, newId);
  const notices = (s: GameState) =>
    characterModule('imp')
      .night?.notices?.(ctx(s))
      .map((n) => n.text)
      .join(' ');
  it.each(['ann', 'ben'])(
    'does not pass the Imp or bounce a Mayor saved by the Innkeeper (%s)',
    (target) => {
      const s = turn(mark(target, 'Safe', 'innkeeper', 'dan'));
      expect(hit(s, target).decisions).toEqual([]);
      expect(hit(s, target).events).toEqual([]);
      expect(notices(s)).not.toContain(
        target === 'ann' ? 'becomes the Imp' : 'choose someone else',
      );
      const released = apply(s, poison('dan'));
      const attack = hit(released, target);
      if (target === 'ann')
        expect(apply(released, ...attack.events).players.cat?.characterId).toBe('imp');
      else expect(attack.decisions[0]?.id).toBe('mayor');
    },
  );
  it('does not predict a starpass through a Monk or a poisoned attack', () => {
    for (const s of [turn(mark('ann', 'Safe', 'monk', 'eve')), turn(poison('ann'))]) {
      expect(notices(s)).not.toContain('becomes the Imp');
      expect(hit(s, 'ann').events).toEqual([]);
    }
  });
  it('does not offer to bounce a Mayor protected by the Tea Lady', () => {
    const protectedMayor = buildGame(
      [
        ['Ann', 'imp'],
        ['Ben', 'monk'],
        ['Cat', 'chef'],
        ['Dan', 'tealady'],
        ['Eve', 'mayor'],
        ['Fin', 'bonecollector', 'evil'],
      ],
      until({ kind: 'night', night: 2 }),
    );
    expect(hit(protectedMayor, 'eve').decisions).toEqual([]);
    const lost = apply(protectedMayor, die('dan'));
    expect(hit(lost, 'eve').decisions[0]?.id).toBe('mayor');
    const restored = apply(lost, mark('dan', 'Has Ability', 'bonecollector', 'fin'));
    expect(hit(restored, 'eve').decisions).toEqual([]);
  });
});
it('does not invite a nomination against an Apprentice who has the Virgin ability', () => {
  const s = day(
    [
      ['Ann', 'apprentice', 'good'],
      ['Ben', 'imp'],
      ['Cat', 'mayor'],
      ['Dan', 'spy'],
    ],
    { type: 'AbilityGained', playerId: 'ann', characterId: 'virgin', cause: 'apprentice' },
  );
  expect(dayActors(s).virgins).toEqual([]);
  expect(notes(s, 'virgin')).toBe('');
});
it('shows both Masters when the Barista lets a Butler act twice', () => {
  const s = day(
    [
      ['Ann', 'butler'],
      ['Ben', 'imp'],
      ['Cat', 'chef'],
      ['Dan', 'barista', 'good'],
    ],
    mark('ann', 'Acts Twice', 'barista', 'dan'),
    mark('ben', 'Master', 'butler', 'ann'),
    mark('cat', 'Master', 'butler', 'ann'),
  );
  expect(notes(s, 'butler')).toContain('Ben');
  expect(notes(s, 'butler')).toContain('Cat');
});
describe('A Bishop arriving or leaving during a nomination', () => {
  const seats: SeatSpec[] = [
    ['Ann', 'virgin'],
    ['Ben', 'chef'],
    ['Cat', 'imp'],
    ['Dan', 'witch'],
    ['Eve', 'monk'],
    ['Fin', 'gnome', 'good'],
  ];
  const recorded = buildGame(seats, [
    extra('bootlegger'),
    { type: 'BootleggerSet', choices: { characterIds: ['towncrier', 'witch'], rules: [] } },
    ...until({ kind: 'day', day: 1 }),
    { type: 'NominationsOpened' },
    mark('ann', 'Amigo', 'gnome', 'fin'),
    mark('ben', 'Cursed', 'witch', 'dan'),
  ]);
  const join: GameEvent[] = [
    { type: 'PlayerSeated', playerId: 'max', name: 'Max', seatIndex: 3 },
    { type: 'CharacterAssigned', playerId: 'max', characterId: 'bishop' },
    { type: 'TravellerAlignmentSet', playerId: 'max', alignment: 'evil' },
  ];
  const nom = (nominatorId: string): GameEvent => ({
    type: 'NominationMade',
    nominationId: 'n',
    nominatorId,
    nomineeId: 'ann',
  });
  const virgin = (s: GameState) =>
    proposeDayAction(s, { kind: 'virgin', virginId: 'ann', nominatorId: 'ben' }, {}, newId);
  it('keeps the real Townsfolk nominator when the Bishop joins', () => {
    const s = apply(recorded, nom('ben'), ...join);
    expect(gnomeOpportunity(s, 'fin')?.nominator?.id).toBe('ben');
    expect(virgin(s).events).toContainEqual(
      expect.objectContaining({ type: 'Executed', playerId: 'ben' }),
    );
    expect(
      proposeDayAction(s, { kind: 'witch', playerId: 'ben' }, {}, newId).events,
    ).toContainEqual(expect.objectContaining({ type: 'PlayerDied', playerId: 'ben' }));
  });
  it('keeps the Storyteller nomination when the Bishop leaves', () => {
    const s = apply(recorded, ...join, nom('max'), { type: 'TravellerLeft', playerId: 'max' });
    expect(virgin(s).events).toContainEqual(
      expect.objectContaining({ type: 'VirginNominated', byStoryteller: true }),
    );
    expect(virgin(s).events.some((e) => e.type === 'Executed')).toBe(false);
  });
  it('credits the required good nomination on Trouble Brewing without a second tap', () => {
    const s = apply(day(seats), ...join);
    expect(bishopOwed(s)).toBe('good');
    expect(bishopOwed(apply(s, ...virgin(s).events))).toBeUndefined();
  });
});
describe('The Drunk with Barista truth', () => {
  const seats = (role: string): SeatSpec[] => [
    ['Ann', 'drunk', role],
    ['Ben', 'imp'],
    ['Cat', 'chef'],
    ['Dan', 'poisoner'],
    ['Eve', 'barista', 'good'],
  ];
  const sober = mark('ann', 'Sober & Healthy', 'barista', 'eve');
  it('cannot kill the Demon, execute a nominator or protect a player', () => {
    const shot = proposeDayAction(
      day(seats('slayer'), sober),
      { kind: 'slayer', slayerId: 'ann', targetId: 'ben' },
      {},
      newId,
    );
    expect(shot.events.some((e) => e.type === 'PlayerDied')).toBe(false);
    const nom = proposeDayAction(
      day(seats('virgin'), sober),
      { kind: 'virgin', virginId: 'ann', nominatorId: 'cat' },
      {},
      newId,
    );
    expect(nom.events.some((e) => e.type === 'Executed')).toBe(false);
    const s = buildGame(seats('monk'), [...until({ kind: 'night', night: 2 }), sober]);
    const act = characterModule('monk').night;
    if (act?.kind !== 'choose') throw Error();
    expect(resolveChoice(ctx(s), act, ['cat'], {}, null).events).toEqual([]);
    expect(statusNotices(s, s.players.ann!, false)[0]?.text).toMatch(
      /Drunk.*no Townsfolk ability/i,
    );
  });
  it('still receives true information and keeps the pretend turn', () => {
    const s = buildGame(seats('empath'), [...n1, sober]);
    const act = characterModule('empath').night;
    if (act?.kind !== 'number') throw Error();
    expect(buildNightPlan(s, tb, 1).some((t) => t.characterId === 'empath')).toBe(true);
    expect(act.answer(ctx(s))).toEqual({ truth: 1, options: [] });
    expect(statusNotices(s, s.players.ann!)[0]?.text).toMatch(/Drunk.*true information/);
  });
});
