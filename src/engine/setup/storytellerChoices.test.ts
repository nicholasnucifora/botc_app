import { expect, it } from 'vitest';
import { CHARACTERS } from '../../data/characters';
import { isManualExtra } from './jinxes';
import { BAD_MOON_RISING, SECTS_AND_VIOLETS, TROUBLE_BREWING } from '../../data/scripts';
import { buildGame, apply, until, type SeatSpec } from '../testing/builders';
import { storytellerGroups, canAddExtra, setupExtrasInPlay } from './storytellerChoices';
import { liveChanges, openingAnnouncements } from './announcements';
import { dayNotices } from '../day/notices';
import { ferrymanOffer } from '../day/nominations';
import { fiddlerAvailable } from '../characters/storyteller/fiddler';
import { canRecordSilence } from '../selectors/consequences';

const all = CHARACTERS.filter(
  (c) => (c.team === 'fabled' || c.team === 'loric') && isManualExtra(c.id),
);
const seats: SeatSpec[] = [
  ['Eve', 'imp'],
  ['Ben', 'soldier'],
  ['Jen', 'chef'],
  ['Dan', 'thief', 'evil'],
];
const add = (characterId: string) => ({ type: 'StorytellerCharacterAdded', characterId }) as const;
const setup = buildGame(seats);
const day = apply(setup, ...until({ kind: 'day', day: 1 }));
const liveIds = ['fiddler', 'doomsayer', 'hellslibrarian', 'ferryman'];

it('offers every manual option once in both bag builders, each with a quick reason', () => {
  for (const state of [undefined, setup]) {
    const groups = storytellerGroups(state);
    expect(new Set(groups.map((g) => g.title)).size).toBe(groups.length);
    const picks = groups.flatMap((g) => g.items);
    expect(picks.map((p) => p.character.id).sort()).toEqual(all.map((c) => c.id).sort());
    for (const { hint, character } of picks) {
      expect(canAddExtra(setup, character.id)).toBe(true);
      expect(hint.trim().length).toBeGreaterThan(0);
      expect(hint.length).toBeLessThanOrEqual(70);
    }
  }
  expect(canAddExtra(setup, 'djinn')).toBe(false);
  expect(liveChanges(setup, liveIds)).toEqual([]);
});

it.each([TROUBLE_BREWING, BAD_MOON_RISING, SECTS_AND_VIOLETS])(
  'only offers usable additions and reads each new rule once on $name',
  (script) => {
    const game = buildGame(seats, [add('gardener')], script.id);
    const night = apply(game, { type: 'NightStarted', night: 1 });
    const discussion = apply(night, { type: 'DawnReached', night: 1 });
    const initial = openingAnnouncements(apply(game, ...liveIds.map(add)), script);
    for (const phase of [night, discussion, apply(discussion, { type: 'NominationsOpened' })]) {
      const groups = storytellerGroups(phase);
      expect(groups.flatMap((g) => g.items.map((i) => i.character.id))).toEqual(liveIds);
      expect(groups.every((g) => g.items.length)).toBe(true);
      expect(setupExtrasInPlay(phase)).toEqual(['gardener']);
      for (const c of all) expect(canAddExtra(phase, c.id)).toBe(liveIds.includes(c.id));
      const changes = liveChanges(
        phase,
        all.map((c) => c.id),
      );
      expect(changes).toHaveLength(4);
      for (const { character, words, prompt } of changes) {
        expect(initial.find((a) => a.character.id === character.id)?.words).toEqual([words]);
        expect(prompt).toBeTruthy();
        expect(words).not.toMatch(/\b(Eve|Ben|Jen|Dan|Gardener)\b/);
      }
      const active = apply(phase, ...changes.map((c) => c.event));
      expect(liveChanges(active, active.storytellerCharacters)).toEqual([]);
      expect(fiddlerAvailable(active)).toBe(true);
      expect(active.fiddler).toBeNull();
      expect(canRecordSilence(active, 'ben')).toBe(true);
      if (phase.phase.kind === 'day')
        expect(dayNotices(active).some((n) => n.act?.kind === 'doomsayer')).toBe(true);
    }
  },
);

it('updates choices as the living count changes and keeps the final day decision separate', () => {
  const three = apply(day, { type: 'PlayerDied', playerId: 'ben', cause: 'other' });
  expect(canAddExtra(three, 'doomsayer')).toBe(false);
  expect(storytellerGroups(three).flatMap((g) => g.items.map((i) => i.character.id))).not.toContain(
    'doomsayer',
  );
  expect(canAddExtra(apply(three, { type: 'PlayerRevived', playerId: 'ben' }), 'doomsayer')).toBe(
    true,
  );
  expect(liveChanges(day, ['ferryman'])[0]?.showDayNotes).toBe(false);
  const [change] = liveChanges(three, ['ferryman']);
  expect(change?.showDayNotes).toBe(true);
  const active = apply(three, change!.event);
  expect(ferrymanOffer(active)?.prompt).toBe(true);
  expect(active.ferryman).toBeNull();
  const returned = apply(active, { type: 'FerrymanDecided', finalDay: true });
  expect(liveChanges(returned, [])).toEqual([]);
  const legacy = apply(returned, { type: 'StorytellerCharacterRemoved', characterId: 'ferryman' });
  expect(canAddExtra(legacy, 'ferryman')).toBe(false);
});

it('does not offer an impossible contest or leave an empty purpose group', () => {
  const noDemon = buildGame(
    [
      ['Ben', 'chef'],
      ['Dan', 'poisoner'],
    ],
    until({ kind: 'day', day: 1 }),
  );
  const sameTeam = buildGame(
    [
      ['Eve', 'imp'],
      ['Dan', 'poisoner'],
    ],
    until({ kind: 'day', day: 1 }),
  );
  for (const state of [noDemon, sameTeam]) {
    expect(canAddExtra(state, 'fiddler')).toBe(false);
    expect(storytellerGroups(state).map((g) => g.title)).toEqual(['Keep everyone involved']);
  }
});

it('previews the loss of private reminders and protects a Duchess visit already underway', () => {
  const active = apply(
    day,
    add('hellslibrarian'),
    add('duchess'),
    { type: 'LibrarianConsequenceSet', playerId: 'ben', reminderId: 'memo', reminder: 'later' },
    { type: 'DuchessVisitorsSet', visitorIds: ['eve', 'ben', 'dan'], falseInfoId: 'ben' },
  );
  expect(liveChanges(active, []).map((c) => c.prompt)).toEqual([
    'This clears the remaining silence reminders.',
    'This clears the recorded volunteers.',
  ]);
  expect(active.librarianCases).toHaveLength(1);
  const visits = apply(
    active,
    { type: 'NightStarted', night: 2 },
    {
      type: 'NightStepCompleted',
      night: 2,
      stepId: 'duchess',
      result: {
        kind: 'duchess',
        visitorIds: ['eve', 'ben', 'dan'],
        evil: 2,
        wrong: 1,
        falseInfoId: 'ben',
      },
    },
  );
  expect(liveChanges(visits, ['hellslibrarian'])).toEqual([]);
  const completed = apply(
    visits,
    ...[1, 2, 3].map(
      (n) =>
        ({
          type: 'NightStepCompleted',
          night: 2,
          stepId: 'duchess-visit-' + n,
          result: { kind: 'done' },
        }) as const,
    ),
  );
  expect(liveChanges(completed, ['hellslibrarian'])[0]?.character.id).toBe('duchess');
});

it('keeps old games readable, and only announces actual, permitted changes', () => {
  const old = apply(
    day,
    add('bigwig'),
    add('angel'),
    add('buddhist'),
    add('duchess'),
    add('hellslibrarian'),
  );
  expect(setupExtrasInPlay(old)).toEqual(['bigwig', 'angel', 'buddhist', 'duchess']);
  expect(liveChanges(old, old.storytellerCharacters)).toEqual([]);
  const changes = liveChanges(old, ['hellslibrarian', 'fiddler', 'fiddler', 'sentinel', 'djinn']);
  expect(changes.map((c) => c.character.id).sort()).toEqual([
    'angel',
    'buddhist',
    'duchess',
    'fiddler',
  ]);
  const next = apply(old, ...changes.map((c) => c.event));
  expect(next.storytellerCharacters).toEqual(['bigwig', 'hellslibrarian', 'fiddler']);
  expect(
    apply(next, { type: 'StorytellerCharacterRemoved', characterId: 'bigwig' })
      .storytellerCharacters,
  ).not.toContain('bigwig');
  const finished = apply(next, { type: 'GameEnded', winner: 'evil', reason: 'Two left.' });
  expect(liveChanges(finished, [])).toEqual([]);
});
