import { expect, it } from 'vitest';
import { getScript } from '../../../data/scripts';
import { dayNotices } from '../../day/notices';
import { gameEventSchema, type GameEvent } from '../../model/events';
import { librarianDue, canRecordSilence } from '../../selectors/consequences';
import { angelCases } from '../../selectors/angel';
import { resolveDemonKill, resolveDemonKills } from '../../resolution/demonKill';
import { librarianDeath } from './hellsLibrarian';
import { seatEvents } from '../../testing/builders';
import { withPeople } from '../../history/people';
import { replay } from '../../reducer';
import { openingAnnouncements } from '../../setup/announcements';
import { apply, buildGame, until, type SeatSpec } from '../../testing/builders';

const table: SeatSpec[] = [
  ['Will', 'chef'],
  ['Eve', 'imp'],
  ['Max', 'poisoner'],
  ['Jen', 'empath'],
  ['Anna', 'slayer'],
  ['Nick', 'butcher', 'good'],
];
const add = { type: 'StorytellerCharacterAdded', characterId: 'hellslibrarian' } as const;
const remove = { type: 'StorytellerCharacterRemoved', characterId: 'hellslibrarian' } as const;
const day = until({ kind: 'day', day: 1 });
const dusk = { type: 'NightStarted', night: 2 } as const;
const note = {
  type: 'LibrarianConsequenceSet',
  reminderId: 'a',
  playerId: 'jen',
  reminder: { when: 'nominations', note: 'No vote for Jen today.' },
} as const;
const dismiss = { ...note, reminder: null } as const;
const later = { ...note, reminder: 'later' } as const;

it.each(['trouble-brewing', 'sects-and-violets', 'bad-moon-rising'])(
  'announces once on %s and records only a manual consequence',
  (scriptId) => {
    const script = getScript(scriptId);
    const setup = buildGame(table, [add], scriptId);
    expect(
      openingAnnouncements(setup, script).filter((a) => a.character.id === 'hellslibrarian'),
    ).toHaveLength(1);
    const before = apply(setup, ...day);
    expect(dayNotices(before).some((n) => n.characterId === 'hellslibrarian')).toBe(false);
    expect(gameEventSchema.safeParse(note).success).toBe(true);
    const after = apply(before, note);
    expect(after.librarianCases).toHaveLength(1);
    expect(after.players).toEqual(before.players);
    expect(apply(after, dismiss).librarianCases).toEqual([]);
  },
);

const newId = () => 'test';
const nominations = { type: 'NominationsOpened' } as const;
const dawn = { type: 'DawnReached', night: 2 } as const;
const nextNight = { type: 'NightStarted', night: 3 } as const;
const attack = {
  ...note,
  playerId: 'eve',
  reminder: { when: 'night', note: 'Skip their next attack.', attack: true },
} as const;
const angel = { type: 'StorytellerCharacterAdded', characterId: 'angel' } as const;
const wait = { ...later, playerId: 'max', reminderId: 'b' } as const;
const death: GameEvent = { type: 'PlayerDied', playerId: 'jen', cause: 'other' };

it('keeps deferred decisions separate, even for repeat interruptions and edits', () => {
  const original = buildGame(table, [...day, add, later, wait, { ...note, reminderId: 'c' }]);
  expect(librarianDue(original).map((c) => c.playerId)).toEqual(['jen', 'max']);
  const recorded = apply(original, note);
  expect(librarianDue(recorded).map((c) => c.playerId)).toEqual(['max']);
  expect(librarianDue(apply(recorded, nominations))).toHaveLength(3);
  const handled = apply(recorded, dismiss);
  expect(handled.librarianCases.map((c) => c.reminderId)).toEqual(['b', 'c']);
  expect(original.librarianCases[0]?.reminder).toBeNull();
  expect(apply(handled, remove, add).librarianCases).toEqual([]);
});

it('filters by stage, day and night actor, keeping the scheduled round on edits', () => {
  const saved = buildGame(table, [
    add,
    ...day,
    note,
    attackWithId('b'),
    { ...note, reminderId: 'c', reminder: { when: 'day', note: 'One syllable' } },
  ]);
  expect(librarianDue(saved)).toEqual([]);
  const night = apply(saved, dusk);
  expect(librarianDue(night, { kind: 'dusk', actorIds: [] })).toHaveLength(1);
  expect(librarianDue(night, { kind: 'character', actorIds: ['max'] })).toEqual([]);
  const edited = apply(night, {
    ...attackWithId('b'),
    reminder: { ...attack.reminder, note: 'Miss one' },
  });
  expect(librarianDue(edited, { kind: 'character', actorIds: ['eve'] })[0]?.reminder).toMatchObject(
    { due: 2, note: 'Miss one' },
  );
  expect(librarianDue(edited, { kind: 'dawn', actorIds: [] }).map((c) => c.reminderId)).toEqual([
    'a',
    'c',
  ]);
  expect(librarianDue(apply(edited, dawn)).map((c) => c.reminderId)).toEqual(['c']);
  expect(librarianDue(apply(edited, dawn, nominations))).toHaveLength(2);
  const future = apply(night, attackWithId('d'));
  expect(librarianDue(future, { kind: 'character', actorIds: ['eve'] })).toHaveLength(1);
  expect(
    librarianDue(apply(future, dawn, nextNight), { kind: 'character', actorIds: ['eve'] }),
  ).toHaveLength(2);
});

function attackWithId(reminderId: string) {
  return { ...attack, reminderId };
}

it('allows notes for dead players, never offers a second death or a departed player', () => {
  const dead = buildGame(table, [add, ...day, death, note]);
  expect(librarianDue(apply(dead, nominations))).toHaveLength(1);
  expect(librarianDeath(dead, 'jen', {}, newId).blocked).toBeTruthy();
  expect(canRecordSilence(dead, 'jen')).toBe(true);
  const traveller = apply(
    dead,
    { ...wait, playerId: 'nick' },
    { type: 'TravellerLeft', playerId: 'nick' },
  );
  expect(traveller.librarianCases).toHaveLength(1);
  expect(canRecordSilence(traveller, 'nick')).toBe(false);
  const left = apply(traveller, wait, { type: 'PlayerDied', cause: 'left', playerId: 'max' });
  expect(left.librarianCases).toHaveLength(1);
  expect(() => apply(left, wait)).toThrow();
  expect(() => apply(left, { ...note, playerId: 'eve' })).toThrow();
  expect(() => apply(buildGame(table, day), note)).toThrow();
  expect(() => apply(buildGame(table, [add]), note)).toThrow();
  expect(
    gameEventSchema.safeParse({ ...note, reminder: { when: 'now', note: '  ' } }).success,
  ).toBe(false);
});

it('offers an attack choice without consuming an Angel reminder or making decisions for the Storyteller', () => {
  const state = buildGame(table, [
    add,
    angel,
    { type: 'AngelProtectionSet', playerIds: ['jen'] },
    ...day,
    death,
    {
      type: 'AngelConsequenceSet',
      deathIndex: 0,
      reminder: { playerId: 'eve', ...attack.reminder },
    },
    attack,
    dusk,
  ]);
  const act = (answers: Record<string, string>) =>
    resolveDemonKill(state, 'eve', 'will', answers, newId);
  const first = { 'angel-0': 'normal' };
  expect(act(first).events).toEqual([]);
  expect(act(first).decisions.map((d) => d.id)).toEqual(['angel-0', 'librarian-a']);
  const redirected = apply(
    state,
    ...act({ ...first, 'librarian-a': 'redirect', 'librarian-a-target': 'max' }).events,
  );
  expect(redirected.players.will!.alive).toBe(true);
  expect(redirected.players.max!.alive).toBe(false);
  expect(redirected.librarianCases).toHaveLength(0);
  expect(angelCases(redirected)).toHaveLength(1);
  const normal = apply(state, ...act({ ...first, 'librarian-a': 'normal' }).events);
  expect(normal.players.will!.alive).toBe(false);
  expect(normal.librarianCases).toHaveLength(1);
});

it('stops just one Shabaloth attack after an explicit choice', () => {
  const state = buildGame([['Eve', 'shabaloth'], ...table.slice(2)], [add, ...day, attack, dusk]);
  const result = resolveDemonKills(
    state,
    'eve',
    ['jen', 'anna'],
    { '1:librarian-a': 'stop' },
    newId,
  );
  const after = apply(state, ...result.events);
  expect(after.players.jen!.alive).toBe(true);
  expect(after.players.anna!.alive).toBe(false);
  expect(after.librarianCases).toEqual([]);
});

it('checks a Librarian death for protection, Angel, succession, and wins, without an execution', () => {
  const state = buildGame(table, [
    add,
    angel,
    { type: 'AngelProtectionSet', playerIds: ['jen'] },
    ...day,
    later,
  ]);
  const result = librarianDeath(state, 'jen', {}, newId, state.librarianCases[0]);
  const dead = apply(state, ...result.events);
  expect(dead.deaths[0]?.cause).toBe('hellslibrarian');
  expect(dead.executions).toEqual([]);
  expect(dead.librarianCases).toEqual([]);
  expect(angelCases(dead)).toHaveLength(1);
  expect(librarianDeath(state, 'eve', {}, newId).win?.winner).toBe('good');
  const night = buildGame(
    [...table, ['Sue', 'scarletwoman'], ['Phil', 'fool']],
    [add, ...day, dusk],
  );
  const protectedHit = librarianDeath(night, 'phil', {}, newId);
  expect(apply(night, ...protectedHit.events).players.phil!.alive).toBe(true);
  const pass = librarianDeath(night, 'eve', {}, newId);
  expect(pass.win).toBeNull();
  expect(apply(night, ...pass.events).players.sue!.characterId).toBe('imp');
});

it('waits for the Sweetheart decision and resolves it on the chosen person', () => {
  const s = buildGame([...table, ['Sam', 'sweetheart']], [add, ...day, dusk]);
  const pending = librarianDeath(s, 'sam', {}, newId);
  expect(pending.decisions[0]?.id).toBe('sweetheart');
  expect(pending.events).toHaveLength(0);
  const after = apply(s, ...librarianDeath(s, 'sam', { sweetheart: 'max' }, newId).events);
  expect(after.reminders.some((r) => r.playerId === 'max' && r.label === 'Drunk')).toBe(true);
});

it('restores notes from the log and rewords names when moving the game', () => {
  const events = [...seatEvents(table), add, ...day, note];
  const log = events.map((event, i) => ({
    event,
    seq: i + 1,
    action: i + 1,
    at: '2026-12-16T00:00:00Z',
  }));
  const moved = withPeople(log, new Map([['jen', { rosterId: 'new', name: 'Jo' }]]));
  const restored = replay(moved.map((l) => gameEventSchema.parse(l.event)));
  expect(restored.librarianCases[0]?.reminder?.note).toBe('No vote for Jo today.');
});
