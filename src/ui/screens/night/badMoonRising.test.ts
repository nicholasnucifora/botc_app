import { grimoireSeat, hasFamilyMark, remindersFor } from '../../components/grimoireSeat';
import { createElement } from 'react';
import { renderToStaticMarkup as render } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { runnerFor } from '../../../app/nightRunner';
import { BAD_MOON_RISING as script } from '../../../data/scripts';
import { gameEventSchema, type GameEvent } from '../../../engine/model/events';
import { nightContext, evilInfoCard, stepNotices } from '../../../engine/night/brief';
import { buildNightPlan, stepBehaviour, nightVisits } from '../../../engine/night/plan';
import { executePlayer, killPlayer } from '../../../engine/resolution/kill';
import { apply, buildGame, until, type SeatSpec } from '../../../engine/testing/builders';
import { PlayerStage } from './PlayerStage';
import { completeShownStep, decideOutcome, familyClue, type StepEnv } from './stepEnv';

function visit(role: string, night: number, extra: GameEvent[] = []) {
  const state = buildGame(
    [
      ['Ann', role],
      ['Ben', 'professor'],
      ['Cat', 'pukka'],
      ['Dan', 'assassin'],
      ['Eve', 'gambler'],
    ],
    [...until({ kind: 'day', day: night - 1 }), ...extra, { type: 'NightStarted', night }],
    script.id,
  );
  const step = buildNightPlan(state, script, night).find((s) => s.id === role)!;
  const env: StepEnv = {
    state,
    night,
    step,
    ctx: nightContext(state, night, state.players.ann!, () => 'test', step),
    behaviour: stepBehaviour(step, night),
    runner: runnerFor(null, state.id, night, step.id),
    set: vi.fn(),
    complete: vi.fn(),
  };
  return env;
}

const dead = (playerId: string): GameEvent => ({ type: 'PlayerDied', playerId, cause: 'other' });

function withLunatic(
  role = 'pukka',
  night = 1,
  picks: string[] = ['ben'],
  small = false,
  extra: GameEvent[] = [],
) {
  const state = buildGame(
    [
      ['Paris', role],
      ['Ben', 'professor'],
      ['Cat', 'lunatic'],
      ['Dan', 'assassin'],
      ['Eve', 'exorcist'],
      ['Finn', 'gambler'],
      ...(small ? [] : [['Gia', 'chambermaid'] as SeatSpec, ['Hal', 'sailor'] as SeatSpec]),
    ],
    [
      ...until({ kind: 'night', night }),
      ...extra,
      {
        type: 'NightStepCompleted',
        night,
        stepId: night === 1 ? 'lunatic-attack' : 'lunatic',
        wokePlayerId: 'cat',
        result: picks.length ? { kind: 'choice', playerIds: picks } : { kind: 'declined' },
      },
    ],
    script.id,
  );
  const plan = nightVisits(state, script, night);
  const step = plan.find((s) => s.id === role)!;
  const pick = (choices: string[] = []) =>
    render(
      createElement(PlayerStage, {
        env: {
          state,
          night,
          step,
          ctx: nightContext(state, night, state.players.paris!, () => 'id', step),
          behaviour: stepBehaviour(step, night),
          runner: { ...runnerFor(null, state.id, night, step.id), choices },
          set: vi.fn(),
          complete: vi.fn(),
        },
      }),
    );
  return { state, plan, pick };
}

it.each([true, false])(
  'confirms the real Demon privately at the Lunatic introduction, small game %s',
  (small) => {
    const state = buildGame(
      [
        ['Paris', 'po'],
        ['Ben', 'professor'],
        ['Cat', 'lunatic'],
        ['Dan', 'assassin'],
        ['Eve', 'exorcist'],
        ['Finn', 'gambler'],
        ...(small
          ? []
          : ([
              ['Gia', 'chambermaid'],
              ['Hal', 'sailor'],
            ] as SeatSpec[])),
      ],
      until({ kind: 'night', night: 1 }),
      script.id,
    );
    const plan = nightVisits(state, script, 1);
    const step = plan.find((s) => s.id === (small ? 'meet-lunatic' : 'demoninfo'))!;
    const show = (current: typeof state) =>
      render(
        createElement(PlayerStage, {
          env: {
            state: current,
            night: 1,
            step,
            ctx: undefined,
            behaviour: undefined,
            runner: runnerFor(null, state.id, 1, step.id),
            set: vi.fn(),
            complete: vi.fn(),
          },
        }),
      );
    const info = show(state);
    expect(info).toContain('You are the Po');
    expect(info).toMatch(/Cat/);
    expect(info).not.toMatch(/Professor|Exorcist|Grimoire|Undo/);
    if (small) expect(info).not.toMatch(/Minion|Dan|bluffs/i);
    expect(
      show(apply(state, { type: 'StorytellerCharacterAdded', characterId: 'tor' })),
    ).not.toContain('You are the Po');
  },
);

it.each([true, false])(
  'gives Paris the Lunatic’s pick on the Pukka screen, small game %s',
  (small) => {
    const { state, plan, pick } = withLunatic('pukka', 1, ['ben'], small);
    expect(plan.filter((s) => s.actorIds.includes('paris')).map((s) => s.id)).toEqual(
      small ? ['pukka'] : ['demoninfo', 'pukka'],
    );
    if (!small)
      expect(
        evilInfoCard(
          state,
          plan.find((s) => s.id === 'demoninfo')!,
        )?.lunatics?.[0]?.name,
      ).toBe('Cat');
    const html = pick();
    expect(html).toMatch(/Cat.*Lunatic.*Ben/);
    expect(html).toContain('Ben, chosen by the Lunatic');
    expect(html).not.toMatch(/aria-pressed="true"|Professor|Assassin|Undo|Grimoire/);
    const next = apply(state, {
      type: 'NightStepCompleted',
      night: 1,
      stepId: 'pukka',
      wokePlayerId: 'paris',
      result: { kind: 'choice', playerIds: ['eve'] },
    });
    expect(nightVisits(next, script, 1).some((s) => s.id === 'lunatic-attack-told')).toBe(false);
  },
);

it('still introduces the Lunatic without an attack and tells a resting Demon separately', () => {
  const n1 = buildGame(
    [
      ['Ann', 'zombuul'],
      ['Ben', 'professor'],
      ['Cat', 'lunatic'],
      ['Dan', 'assassin'],
      ['Eve', 'sailor'],
      ['Finn', 'gambler'],
    ],
    [
      ...until({ kind: 'night', night: 1 }),
      { type: 'DrunkCharacterChosen', playerId: 'cat', believedCharacterId: 'po' },
    ],
    script.id,
  );
  const intro = nightVisits(n1, script, 1).filter((s) => s.actorIds.includes('ann'));
  expect(intro).toMatchObject([{ id: 'meet-lunatic', message: 'Cat is the Lunatic.' }]);
  const n2 = apply(
    n1,
    { type: 'DawnReached', night: 1 },
    dead('dan'),
    { type: 'NightStarted', night: 2 },
    {
      type: 'NightStepCompleted',
      night: 2,
      stepId: 'lunatic',
      result: { kind: 'choice', playerIds: ['ben'] },
    },
  );
  const resting = nightVisits(n2, script, 2).filter((s) => s.actorIds.includes('ann'));
  expect(resting).toMatchObject([{ id: 'lunatic-told', message: expect.stringContaining('Ben') }]);
  expect(stepNotices(n2, resting[0]!, 2, () => 'test')[0]?.text).toMatch(/Cat.*Lunatic.*Ben/);
});

it('keeps both orders distinct and conveys an empty Lunatic choice without a ribbon', () => {
  const html = withLunatic('shabaloth', 2, ['eve', 'ben']).pick(['ben', 'eve']);
  expect(html).toMatch(/Eve then Ben/);
  expect(html).toContain('Ben, pick 1 of 2, chosen by the Lunatic');
  expect(html).toContain('Eve, pick 2 of 2, chosen by the Lunatic');
  const pass = withLunatic('po', 2, []).pick();
  expect(pass).toMatch(/Lunatic.*no-one/);
  expect(pass).not.toContain('lunatic-ribbon');
});

it('keeps Lunatic news available if the Pukka is exorcised, but private if poisoned or previously shown', () => {
  const { state } = withLunatic('pukka', 2);
  const stopped = apply(state, {
    type: 'NightStepCompleted',
    night: 2,
    stepId: 'exorcist',
    result: { kind: 'choice', playerIds: ['paris'] },
  });
  const visits = nightVisits(stopped, script, 2);
  expect(visits.find((s) => s.id === 'pukka')?.asleep).toBe(true);
  expect(visits.find((s) => s.id === 'exorcist-told')?.lunaticInfo).toEqual([
    { playerId: 'cat', picks: ['ben'] },
  ]);
  const old = apply(state, {
    type: 'NightStepCompleted',
    night: 2,
    stepId: 'lunatic-told',
    result: { kind: 'done' },
  });
  expect(nightVisits(old, script, 2).find((s) => s.id === 'pukka')?.lunaticInfo).toBeUndefined();
  const impaired = withLunatic('pukka', 2, ['ben'], false, [
    {
      type: 'ReminderAdded',
      reminderId: 'x',
      playerId: 'cat',
      sourcePlayerId: 'paris',
      sourceCharacterId: 'pukka',
      label: 'Poisoned',
      expires: 'never',
    },
  ]);
  expect(impaired.pick()).not.toMatch(/Lunatic/i);
});

it('keeps Tor neutral and bundles two pretend turns only on the first real attack', () => {
  const tor = withLunatic('pukka', 2, ['ben'], false, [
    { type: 'StorytellerCharacterAdded', characterId: 'tor' },
  ]);
  expect(tor.pick()).not.toMatch(/Lunatic|Pukka/i);
  expect(tor.plan.find((s) => s.id === 'lunatic-told')?.message).toContain('Ben');
  const { state } = withLunatic('pukka', 1);
  const doubled = apply(
    state,
    ...['paris', 'cat'].map((playerId): GameEvent => ({
      type: 'ReminderAdded',
      playerId,
      reminderId: playerId,
      label: 'Acts Twice',
      expires: 'dusk',
      sourcePlayerId: null,
      sourceCharacterId: 'barista',
    })),
    {
      type: 'NightStepCompleted',
      night: 1,
      stepId: 'lunatic-twice-attack',
      result: { kind: 'choice', playerIds: ['eve'] },
    },
  );
  const turns = nightVisits(doubled, script, 1).filter((s) => s.characterId === 'pukka');
  expect(turns).toHaveLength(2);
  expect(turns[0]?.lunaticInfo?.map((info) => info.picks)).toEqual([['ben'], ['eve']]);
  expect(turns[1]?.lunaticInfo).toBeUndefined();
});

it('checks the real grandchild and requires a legal false token when a lie is compulsory', () => {
  const env = visit('grandmother', 1);
  env.runner.answer = ['cat'];
  expect(familyClue(env)).toBeUndefined();
  env.runner.answer = ['ben'];
  expect(familyClue(env)?.result).toEqual({ kind: 'players', playerIds: ['ben'] });
  env.ctx = { ...env.ctx!, falseInfo: true };
  env.runner.picked = 'professor';
  expect(familyClue(env)?.result).toBeUndefined();
  env.runner.picked = 'gambler';
  expect(familyClue(env)?.result?.shownCharacterId).toBe('gambler');
});

it('stops a winning Gossip death before the Professor can revive someone', () => {
  const env = visit('gossip', 2, [
    dead('eve'),
    dead('dan'),
    { type: 'DayFlagSet', flag: 'gossipTrue', value: true },
  ]);
  env.runner.decisions = { victim: 'cat' };
  expect(decideOutcome(env)?.win?.winner).toBe('good');
  env.runner.decisions = { victim: 'ann' };
  expect(decideOutcome(env)?.win?.winner).toBe('evil');
});

it('checks the last three when the Tinker or the Moonchild kills, including a protected target', () => {
  const tinker = visit('tinker', 2, [dead('eve'), dead('dan')]);
  tinker.runner.decisions = { dies: 'no' };
  expect(decideOutcome(tinker)?.win).toBeFalsy();
  tinker.runner.decisions = { dies: 'yes' };
  expect(decideOutcome(tinker)?.win?.winner).toBe('evil');
  const moon = visit('moonchild', 2, [
    dead('ann'),
    dead('dan'),
    { type: 'MoonchildChose', moonchildId: 'ann', chosenId: 'ben', good: true },
  ]);
  expect(decideOutcome(moon)?.win?.winner).toBe('evil');
  const safe = apply(moon.state, {
    type: 'ReminderAdded',
    reminderId: 'save',
    label: 'Safe',
    playerId: 'ben',
    sourcePlayerId: null,
    sourceCharacterId: 'innkeeper',
    expires: 'dawn',
  });
  expect(decideOutcome({ ...moon, state: safe })?.win).toBeFalsy();
});

it('keeps a drunk Grandmother’s actual grandchild separate from both parts of the clue across replay', () => {
  const env = visit('grandmother', 1);
  const state = apply(env.state, {
    type: 'ReminderAdded',
    reminderId: 'drink',
    playerId: 'ann',
    sourceCharacterId: 'sailor',
    sourcePlayerId: null,
    label: 'Drunk',
    expires: 'dusk',
  });
  env.state = state;
  env.ctx = nightContext(state, 1, state.players.ann!, () => 'test');
  env.runner = {
    ...env.runner,
    stage: 'player',
    answer: ['ben'],
    subjectId: 'cat',
    picked: 'sailor',
  };
  const page = render(createElement(PlayerStage, { env }));
  expect(page).toContain('Cat');
  expect(page).toContain('Sailor');
  expect(page).not.toMatch(/Pukka|Ben|Professor|Drunk|Grimoire|Undo/);
  completeShownStep(env);
  const result = vi.mocked(env.complete).mock.calls[0]![0];
  const event = gameEventSchema.parse({
    type: 'NightStepCompleted',
    night: 1,
    stepId: 'grandmother',
    result,
  });
  expect(event).toMatchObject({
    result: { playerIds: ['cat'], shownCharacterId: 'sailor', grandchildId: 'ben' },
  });
  const later = apply(
    state,
    event,
    { type: 'DawnReached', night: 1 },
    { type: 'NightStarted', night: 2 },
  );
  expect(['ann', 'ben', 'cat'].map((id) => hasFamilyMark(later, id))).toEqual([true, true, false]);
  expect(remindersFor(later.players.ben!, later)).toContainEqual(
    expect.objectContaining({ characterId: 'grandmother', label: 'Ann’s grandchild' }),
  );
  expect(remindersFor(later.players.cat!, later).some((m) => m.characterId === 'grandmother')).toBe(
    false,
  );
  const hit = killPlayer(later, 'ben', 'demon', {}, () => 'hit');
  expect(apply(later, ...hit.events).players.ann!.alive).toBe(false);
});
it('a Goon handoff only names the new team, never the source or why', () => {
  const state = buildGame(
    [
      ['Ann', 'goon'],
      ['Ben', 'po'],
      ['Cat', 'godfather'],
      ['Dan', 'innkeeper'],
      ['Eve', 'sailor'],
    ],
    [
      ...until({ kind: 'night', night: 2 }),
      gameEventSchema.parse({
        type: 'AlignmentChanged',
        playerId: 'ann',
        cause: 'goon',
        alignment: 'evil',
        showTeam: true,
      }),
      {
        type: 'NightStepCompleted',
        night: 2,
        stepId: 'po',
        result: { kind: 'choice', playerIds: ['ann'] },
      },
    ],
    script.id,
  );
  const step = nightVisits(state, script, 2).find((s) => s.newTeam)!;
  const env: StepEnv = {
    state,
    night: 2,
    step,
    ctx: undefined,
    behaviour: undefined,
    runner: runnerFor(null, state.id, 2, step.id),
    set: vi.fn(),
    complete: vi.fn(),
  };

  const page = render(createElement(PlayerStage, { env }));
  expect(page).toContain('evil');
  expect(page).not.toMatch(/Pukka|Assassin|Cat|Dan|Drunk|Poisoned|Grimoire|Undo|Goon/);
});

const lateSeats: SeatSpec[] = [
  ['Ann', 'fool'],
  ['Ben', 'mastermind'],
  ['Cat', 'chambermaid'],
  ['Dan', 'gossip'],
  ['Eve', 'zombuul'],
];
it('drops the private ALIVE badge on a real Zombuul death during the Mastermind extension', () => {
  const day = buildGame(lateSeats, until({ kind: 'day', day: 1 }), script.id);
  const execute = (state: typeof day) =>
    apply(state, ...executePlayer(state, 'eve', {}, () => 'id').events);
  const apparent = execute(day);
  const seat = (state: typeof day) => grimoireSeat(state.players.eve!, 4, state);
  expect(seat(apparent).dead).toBe(true);
  expect(render(seat(apparent).badge)).toContain('ALIVE');
  const real = execute(
    apply(apparent, { type: 'NightStarted', night: 2 }, { type: 'DawnReached', night: 2 }),
  );
  expect(real.mastermind?.day).toBe(2);
  expect(real.players.eve!.alive).toBe(false);
  expect(seat(real).dead).toBe(true);
  expect(render(seat(real).badge)).not.toContain('ALIVE');
  expect(seat(real).description).not.toContain('is alive');
  expect(
    nightVisits(apply(real, { type: 'NightStarted', night: 3 }), script, 3).some(
      (s) => s.id === 'zombuul',
    ),
  ).toBe(false);
});
it('moves the Tea Lady protection marks when a neighbour dies or changes sides', () => {
  const day = buildGame(
    [
      ['Ann', 'fool'],
      ['Ben', 'tealady'],
      ['Cat', 'goon'],
      ['Dan', 'gossip'],
      ['Eve', 'shabaloth'],
    ],
    until({ kind: 'day', day: 1 }),
    script.id,
  );
  const protectedIds = (s: typeof day) =>
    s.seating.filter((id) =>
      remindersFor(s.players[id]!, s).some((m) => m.characterId === 'tealady'),
    );
  expect(protectedIds(day)).toEqual(['ann', 'cat']);
  const turned = apply(day, {
    type: 'AlignmentChanged',
    playerId: 'cat',
    alignment: 'evil',
    cause: 'goon',
  });
  expect(protectedIds(turned)).toEqual([]);
  const after = apply(turned, dead('cat'));
  expect(protectedIds(after)).toEqual(['ann', 'dan']);
  expect(protectedIds(apply(after, dead('ben')))).toEqual([]);
});
it('shows three attacks for a charged Po through an exorcism, then clears it on attack', () => {
  const state = buildGame(
    [
      ['Ann', 'po'],
      ['Ben', 'exorcist'],
      ['Cat', 'chambermaid'],
      ['Dan', 'gossip'],
      ['Eve', 'assassin'],
    ],
    [
      ...until({ kind: 'night', night: 2 }),
      { type: 'NightStepCompleted', night: 2, stepId: 'po', result: { kind: 'declined' } },
      { type: 'DawnReached', night: 2 },
      { type: 'NightStarted', night: 3 },
      {
        type: 'NightStepCompleted',
        night: 3,
        stepId: 'exorcist',
        result: { kind: 'choice', playerIds: ['ann'] },
      },
      {
        type: 'NightStepCompleted',
        night: 3,
        stepId: 'po',
        result: { kind: 'done' },
        wokePlayerId: null,
      },
    ],
    script.id,
  );
  const marks = (s: typeof state) => remindersFor(s.players.ann!, s).map((m) => m.label);
  expect(marks(state)).toContain('3 attacks');
  const after = apply(
    state,
    { type: 'DawnReached', night: 3 },
    { type: 'NightStarted', night: 4 },
    {
      type: 'NightStepCompleted',
      night: 4,
      stepId: 'po',
      result: { kind: 'choice', playerIds: ['ben', 'cat', 'dan'] },
    },
  );
  expect(marks(after)).not.toContain('3 attacks');
});
it('pauses the Courtier effect during a Minstrel song without extending the drink', () => {
  const players: SeatSpec[] = [
    ['Ann', 'minstrel'],
    ['Ben', 'courtier'],
    ['Cat', 'chambermaid'],
    ['Dan', 'assassin'],
    ['Eve', 'po'],
    ['Fin', 'judge'],
  ];
  const initial = buildGame(
    players,
    [
      ...until({ kind: 'night', night: 1 }),
      {
        type: 'ReminderAdded',
        playerId: 'eve',
        reminderId: 'drink',
        sourceCharacterId: 'courtier',
        sourcePlayerId: 'ben',
        label: 'Drunk',
        expires: 'never',
        untilNight: 4,
      },
      { type: 'DawnReached', night: 1 },
    ],
    script.id,
  );
  const marks = (s: typeof initial, id: string) =>
    remindersFor(s.players[id]!, s).map((m) => m.label);
  expect(marks(initial, 'eve')).toEqual(['Drunk 1/3']);
  const song = apply(initial, ...executePlayer(initial, 'dan', {}, () => 'song').events, {
    type: 'NightStarted',
    night: 2,
  });
  expect(marks(song, 'ann')).toEqual(['Song active']);
  expect(marks(song, 'eve')).toEqual(['Drunk']);
  expect(marks(song, 'ben')).toEqual(['Drunk']);
  expect(marks(song, 'fin')).toEqual([]);
  const sober = apply(song, { type: 'DawnReached', night: 2 }, { type: 'NightStarted', night: 3 });
  expect(marks(sober, 'ann')).toEqual([]);
  expect(marks(sober, 'eve')).toEqual(['Drunk 3/3']);
  const expired = apply(
    sober,
    { type: 'DawnReached', night: 3 },
    { type: 'NightStarted', night: 4 },
  );
  expect(marks(expired, 'eve')).toEqual([]);
});
