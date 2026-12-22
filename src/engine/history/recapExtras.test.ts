import { expect, it } from 'vitest';
import { TROUBLE_BREWING, BAD_MOON_RISING, SECTS_AND_VIOLETS } from '../../data/scripts';
import { noteText } from '../day/note';
import { gameEventSchema, type GameEvent, type LoggedEvent } from '../model/events';
import { seatEvents, type SeatSpec } from '../testing/builders';
import { gameRecap } from './recap';
import { replay } from '../reducer';
import { spendFibbin } from '../characters/storyteller/fibbin';
import { librarianDeath } from '../characters/storyteller/hellsLibrarian';
import { resolveDemonKill } from '../resolution/demonKill';

const seats: SeatSpec[] = [
  ['Eve', 'imp'],
  ['Dan', 'empath'],
  ['Josh', 'chef'],
  ['Dom', 'poisoner'],
  ['Ann', 'monk'],
];
function review(extras: string[], script = TROUBLE_BREWING, table = seats) {
  const log: LoggedEvent[] = [];
  function record(...events: GameEvent[]) {
    const action = (log.at(-1)?.action ?? 0) + 1;
    for (const e of events)
      log.push({
        event: gameEventSchema.parse(e),
        at: '2026-01-01T00:00:00.000Z',
        seq: log.length + 1,
        action,
      });
  }
  record(
    ...seatEvents(table, script.id),
    ...extras.map((characterId) => ({ type: 'StorytellerCharacterAdded', characterId }) as const),
  );
  const state = () => replay(log.map((l) => l.event));
  const entries = () => gameRecap(log, script);
  const text = (title: string) =>
    entries()
      .filter((e) => e.title === title)
      .flatMap((e) => e.lines.map((l) => noteText(l, e.state)))
      .join(' ');
  return {
    record,
    state,
    entries,
    text,
    night: (night: number) => record({ type: 'NightStarted', night }),
    day: (night: number) => record({ type: 'DawnReached', night }),
  };
}
it.each([TROUBLE_BREWING, BAD_MOON_RISING, SECTS_AND_VIOLETS])(
  'shows the actual Angel assignment, source and affected seats on $name',
  (script) => {
    const g = review(['angel', 'hellslibrarian'], script);
    g.record({ type: 'AngelProtectionSet', playerIds: ['josh'] });
    g.night(1);
    g.day(1);
    g.record({ type: 'PlayerDied', playerId: 'josh', cause: 'other' });
    g.record({
      type: 'AngelConsequenceSet',
      deathIndex: 0,
      reminder: { playerId: 'dom', when: 'now', note: 'Sit out one vote' },
    });
    g.record({ type: 'AngelConsequenceSet', deathIndex: 0, reminder: null });
    g.record({
      type: 'LibrarianConsequenceSet',
      playerId: 'ann',
      reminderId: 'L',
      reminder: 'later',
    });
    g.record({
      type: 'LibrarianConsequenceSet',
      playerId: 'ann',
      reminderId: 'L',
      reminder: { when: 'night', note: 'Whisper only' },
    });
    g.record({ type: 'LibrarianConsequenceSet', playerId: 'ann', reminderId: 'L', reminder: null });
    expect(g.text('Angel')).toMatch(/Josh.*Dom.*Sit out one vote/);
    expect(
      g.entries().find((e) => e.title === 'Angel' && e.phase.kind === 'day')?.playerIds,
    ).toEqual(expect.arrayContaining(['josh', 'dom']));
    expect(g.text('Hell’s Librarian')).toMatch(/Ann.*Whisper only/);
    expect(g.text('Hell’s Librarian')).not.toMatch(/later/);
  },
);
it('preserves both Savant statements and Fibbin attribution even after the visit is corrected', () => {
  const g = review(['fibbin'], SECTS_AND_VIOLETS, [
    ['Ben', 'savant'],
    ['Eve', 'vigormortis'],
  ]);
  g.night(1);
  g.day(1);
  const visit = {
    type: 'SavantTold',
    savantId: 'ben',
    statements: ['Discard this', 'Old sentence'],
    truths: [false, false],
  } as const;
  g.record(...spendFibbin(g.state(), g.state().players.ben!, () => 'test'), {
    ...visit,
    statements: [...visit.statements],
    truths: [false, false],
  });
  g.record({ ...visit, statements: ['Eve is good', 'All are alive'], truths: [true, true] });
  expect(g.text('Savant')).toMatch(/Ben.*Eve is good.*All are alive.*Fibbin/);
  expect(g.text('Savant')).not.toContain('Discard');
});
it('returns votes to named players once, excluding saved tokens and votes spent that day', () => {
  const g = review(['ferryman']);
  g.night(1);
  g.day(1);
  for (const playerId of ['dan', 'dom', 'ann'])
    g.record({ type: 'PlayerDied', playerId, cause: 'other' });
  g.record({ type: 'DeadVoteSet', playerId: 'dom', spent: true });
  g.record({ type: 'FerrymanDecided', finalDay: false });
  g.night(2);
  g.day(2);
  g.record({ type: 'DeadVoteSet', playerId: 'ann', spent: true });
  g.record({ type: 'FerrymanDecided', finalDay: true });
  expect(g.text('Ferryman')).toMatch(/Dom.*vote/);
  expect(g.text('Ferryman')).not.toMatch(/Ann|Dan/);
  expect(g.entries().filter((e) => e.title === 'Ferryman')).toHaveLength(1);
});
it('shows only given goals, confirmed achievements and delivered clues', () => {
  const g = review(['zenomancer']);
  g.night(1);
  g.record({ type: 'ZenomancerGoalSet', playerId: 'dan', goal: 'hidden draft', given: false });
  g.record({ type: 'ZenomancerGoalSet', playerId: 'dan', goal: 'Lead a song', given: true });
  g.day(1);
  g.record({ type: 'ZenomancerGoalAchieved', playerId: 'dan' });
  g.record({ type: 'ZenomancerCluePrepared', playerId: 'dan', clue: 'secret draft' });
  g.record({ type: 'ZenomancerClueGiven', playerId: 'dan', clue: 'Eve is evil' });
  expect(g.text('Zenomancer')).toMatch(/Dan.*Lead a song.*achieved.*Eve is evil/);
  expect(g.text('Zenomancer')).not.toMatch(/draft/);
});
it.each(['stop', 'redirect'])('reports the actual Angel attack decision, %s', (decision) => {
  const g = review(['angel']);
  g.record({ type: 'AngelProtectionSet', playerIds: ['josh'] });
  g.night(1);
  g.day(1);
  g.record({ type: 'PlayerDied', playerId: 'josh', cause: 'other' });
  g.record({
    type: 'AngelConsequenceSet',
    deathIndex: 0,
    reminder: {
      playerId: 'eve',
      when: 'night',
      attack: true,
      note: 'Consider changing the attack',
    },
  });
  g.night(2);
  const attack = resolveDemonKill(
    g.state(),
    'eve',
    'ann',
    { 'angel-0': decision, 'angel-0-target': 'dom' },
    () => 'test',
  );
  g.record(...attack.events, {
    type: 'NightStepCompleted',
    night: 2,
    stepId: 'imp',
    result: { kind: 'choice', playerIds: ['ann'] },
  });
  expect(g.text('Angel')).toMatch(
    decision === 'stop' ? /stopped.*Eve.*Ann/i : /redirected.*Eve.*Ann.*Dom/i,
  );
  expect(g.state().players.dom!.alive).toBe(decision === 'stop');
});
const done = (stepId: string, night = 1): GameEvent => ({
  type: 'NightStepCompleted',
  stepId,
  night,
  result: { kind: 'done' },
});

it('links the speaker and the one false registration to the answer, even after switching', () => {
  const g = review(['knaves', 'revolutionary']);
  g.record(
    { type: 'StorytellerSet', name: 'Steve', rosterId: 'steve' },
    { type: 'KnavesSet', name: 'Alex', rosterId: 'alex', liar: 'first' },
    { type: 'RevolutionariesPaired', playerIds: ['dan', 'josh'] },
    { type: 'RevolutionaryWakeSet', together: true },
  );
  g.night(1);
  g.record(
    { type: 'RevolutionaryRegistered', playerId: 'josh', characterId: 'imp', alignment: 'evil' },
    { type: 'KnaveAnswered', playerId: 'dan', speaker: 'second', rule: 'truth' },
    {
      type: 'NightStepCompleted',
      night: 1,
      stepId: 'empath',
      result: { kind: 'number', value: 2 },
    },
  );
  g.day(1);
  g.night(2);
  g.record({ type: 'KnavesSwitched' });
  g.record(
    { type: 'KnaveAnswered', playerId: 'dan', speaker: 'second', rule: 'lie' },
    {
      type: 'NightStepCompleted',
      night: 2,
      stepId: 'empath',
      result: { kind: 'number', value: 0 },
    },
  );
  expect(g.text('Revolutionary')).toMatch(
    /Dan.*Josh.*together.*Josh registered as evil and the Imp/,
  );
  expect(g.text('Knaves')).toMatch(/Alex.*truth.*Steve.*lie.*Switched.*Steve.*truth.*Alex.*lie/);
  expect(g.text('Empath')).toMatch(
    /Dan.*2 evil.*Alex answered Dan.*correct.*0 evil.*Alex answered Dan.*false/,
  );
});

it('shows actual returned Duchess answers and why an earlier small group missed their visit', () => {
  const g = review(['duchess']);
  g.night(1);
  g.day(1);
  g.record({ type: 'DuchessVisitorsSet', visitorIds: ['dan', 'eve'], falseInfoId: null });
  g.night(2);
  g.day(2);
  const visitorIds = ['dan', 'josh', 'eve'];
  g.record({ type: 'DuchessVisitorsSet', visitorIds, falseInfoId: null });
  g.night(3);
  g.record({
    type: 'NightStepCompleted',
    night: 3,
    stepId: 'duchess',
    result: { kind: 'duchess', visitorIds, evil: 1, wrong: 0, falseInfoId: 'josh' },
  });
  g.record(done('duchess-visit-1', 3));
  g.record(done('duchess-visit-2', 3));
  expect(g.text('Duchess')).toMatch(
    /Eve.*Dan.*Nobody visited.*Dan learned 1.*Josh learned 0 .*false.*count was 1/,
  );
  expect(g.text('Duchess')).not.toContain('Eve learned');
});

it('reports a Storm Catcher visit and a saved player even when there was no death', () => {
  const g = review(['stormcatcher', 'hellslibrarian']);
  g.record({ type: 'StormCatcherNamed', characterId: 'empath' });
  g.night(1);
  g.record(done('stormcatcher-visit-1'));
  g.day(1);
  g.record(...librarianDeath(g.state(), 'dan', {}, () => 'test').events);
  expect(g.text('Storm Catcher')).toMatch(
    /Protected Dan.*Eve learned Dan had the Empath.*Dan was saved/,
  );
  expect(g.text('Hell’s Librarian')).toMatch(/Dan.*survived/);
  expect(g.state().deaths).toEqual([]);
});

it('only reports Tor reveals after a private visit, at death or later at night', () => {
  const g = review(['tor']);
  g.night(1);
  g.day(1);
  g.record({ type: 'PlayerDied', playerId: 'dan', cause: 'other' });
  expect(g.text('Tor')).not.toContain('Dan learned');
  g.record({ type: 'TorDeathShown', playerId: 'dan' });
  g.night(2);
  g.record({ type: 'PlayerDied', playerId: 'dom', cause: 'demon' });
  g.record(done('tor-death-1', 2));
  expect(g.text('Tor')).toMatch(/Dan learned.*good Empath.*Dom learned.*evil Poisoner/);
});

it('distinguishes a saved reminder from actually cancelling an attack in an old game', () => {
  const g = review(['hellslibrarian', 'deusexfiasco']);
  g.night(1);
  g.day(1);
  g.record({ type: 'FiascoReminderSet', mode: 'hidden' });
  const entry = { type: 'LibrarianConsequenceSet', playerId: 'eve', reminderId: 'L' } as const;
  g.record({ ...entry, reminder: { note: 'Consider a penalty', when: 'night', attack: true } });
  g.night(2);
  g.record(
    { ...entry, reminder: null },
    {
      type: 'NightStepCompleted',
      night: 2,
      stepId: 'imp',
      result: { kind: 'choice', playerIds: ['dan'] },
    },
  );
  expect(g.text('Hell’s Librarian')).toMatch(/Eve.*Consider a penalty/);
  expect(g.text('Hell’s Librarian')).not.toMatch(/stopped|redirected/i);
  expect(g.entries().some((e) => e.icon?.characterId === 'deusexfiasco')).toBe(false);
});

it('includes a given Artist answer with its source and handles older unsaved answers', () => {
  const g = review(['fibbin'], SECTS_AND_VIOLETS, [
    ['Ben', 'artist'],
    ['Eve', 'vigormortis'],
  ]);
  g.night(1);
  g.day(1);
  const used: GameEvent = {
    type: 'ReminderAdded',
    playerId: 'ben',
    sourcePlayerId: null,
    sourceCharacterId: 'artist',
    label: 'No Ability',
    expires: 'never',
    reminderId: 'artist',
  };
  g.record(
    ...spendFibbin(g.state(), g.state().players.ben!, () => 'false'),
    { type: 'ArtistAnswered', artistId: 'ben', answer: 'no' },
    used,
  );
  expect(g.text('Artist')).toMatch(/Ben.*question: no.*Fibbin/);
  expect(g.entries().filter((e) => e.title === 'Artist')).toHaveLength(1);
  const old = review(['fibbin'], SECTS_AND_VIOLETS, [
    ['Ben', 'artist'],
    ['Eve', 'vigormortis'],
  ]);
  old.night(1);
  old.day(1);
  old.record(...spendFibbin(old.state(), old.state().players.ben!, () => 'false'), used);
  expect(old.text('Artist')).toMatch(/Ben.*asked their question.*Fibbin/);
  expect(old.text('Artist')).not.toMatch(/yes|: no/);
});

it('shows final setup choices, including the Pope bluff, and Toymaker briefings only when completed', () => {
  const g = review(['gardener', 'pope', 'toymaker', 'sentinel', 'bootlegger'], TROUBLE_BREWING, [
    ['Eve', 'imp'],
    ['Dan', 'empath'],
    ['Josh', 'empath'],
    ['Dom', 'poisoner'],
    ['Ann', 'butler'],
  ]);
  g.record({
    type: 'BootleggerSet',
    choices: { characterIds: ['sage'], rules: ['Share one clue.'] },
  });
  g.record({ type: 'BluffsSet', characterIds: ['monk', 'saint', 'empath'] });
  g.night(1);
  expect(g.text('Gardener')).toMatch(/Dan.*Empath/);
  expect(g.text('Pope')).toMatch(/Dan and Josh.*Empath.*bluff/);
  expect(g.text('Sentinel')).toContain('Added one Outsider');
  expect(g.text('Bootlegger')).toMatch(/Sage.*Share one clue/);
  expect(g.text('Toymaker')).toBe('');
  g.record(done('minioninfo'));
  g.record(done('demoninfo'));
  expect(g.text('Toymaker')).toMatch(/Dom.*Eve.*Demon.*Eve.*Dom.*Monk.*Saint.*Empath/);
});
