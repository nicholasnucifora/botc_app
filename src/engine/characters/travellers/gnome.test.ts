import { expect, it } from 'vitest';
import { proposeDayAction } from '../../day/actions';
import { canVote } from '../../day/nominations';
import { amigoChoices, announceAmigo, pendingGnome } from '../../day/gnome';
import { noteText } from '../../day/note';
import { dayNotices } from '../../day/notices';
import type { GameState } from '../../model/state';
import { apply, buildGame, until } from '../../testing/builders';

const setup = (script = 'trouble-brewing') =>
  buildGame(
    [
      ['Ann', 'empath'],
      ['Ben', 'chef'],
      ['Cat', 'recluse'],
      ['Dan', 'spy'],
      ['Eve', 'imp'],
      ['Nick', 'gnome', 'good'],
    ],
    [],
    script,
  );
const dawn = until({ kind: 'day', day: 1 });
const open = { type: 'NominationsOpened' } as const;
const mark = {
  type: 'ReminderAdded',
  reminderId: 'm',
  label: 'Amigo',
  playerId: 'ann',
  sourceCharacterId: 'gnome',
  sourcePlayerId: 'nick',
  expires: 'never',
} as const;
const notice = (s: GameState) => dayNotices(s).find((n) => n.characterId === 'gnome');
const text = (s: GameState) => noteText(notice(s)?.parts ?? [], s);
const kill = (s: GameState, playerId = 'ben') =>
  proposeDayAction(s, { kind: 'gnome', actorId: 'nick', playerId }, {}, () => 'effect');

it('asks for an eligible amigo without choosing one, including optional registration', () => {
  const state = setup();
  const actor = pendingGnome(state)!;
  expect(actor.id).toBe('nick');
  expect(amigoChoices(state, actor).map((p) => p.name)).toEqual(['Ann', 'Ben', 'Cat', 'Dan']);
  expect(announceAmigo(state, actor, 'nick', 'm')).toEqual([]);
  expect(announceAmigo(state, actor, 'eve', 'm')).toEqual([]);
  const events = announceAmigo(state, actor, 'ann', 'm');
  expect(events).toEqual([mark]);
  const announced = apply(state, ...events);
  expect(pendingGnome(announced)).toBeUndefined();
  const changed = apply(announced, {
    type: 'TravellerAlignmentSet',
    playerId: 'nick',
    alignment: 'evil',
  });
  expect(amigoChoices(changed, pendingGnome(changed)!).map((p) => p.name)).toEqual([
    'Cat',
    'Dan',
    'Eve',
  ]);
  expect(
    apply(changed, ...announceAmigo(changed, pendingGnome(changed)!, 'eve', 'm2')).reminders.map(
      (r) => r.playerId,
    ),
  ).toEqual(['eve']);
});

it('asks for a new announcement when a Traveller becomes a Gnome again', () => {
  const other = apply(
    setup(),
    mark,
    ...dawn,
    { type: 'NightStarted', night: 2 },
    { type: 'CharacterChanged', playerId: 'nick', characterId: 'judge', cause: 'cacklejack' },
  );
  expect(pendingGnome(other)).toBeUndefined();
  const back = apply(other, {
    type: 'CharacterChanged',
    playerId: 'nick',
    characterId: 'gnome',
    cause: 'cacklejack',
  });
  expect(pendingGnome(back)?.id).toBe('nick');
});

it('lets the Storyteller identify the nominator, respecting protection, impairment and wins', () => {
  const state = apply(setup('bad-moon-rising'), mark, ...dawn, open);
  expect(kill(state, 'eve').win?.winner).toBe('good');
  const protectedPlayer = apply(state, {
    type: 'CharacterChanged',
    playerId: 'ben',
    characterId: 'sailor',
    cause: 'other',
  });
  expect(kill(protectedPlayer).events).toEqual([]);
  const impaired = apply(state, {
    type: 'ReminderAdded',
    playerId: 'nick',
    label: 'Drunk',
    sourceCharacterId: 'sweetheart',
    sourcePlayerId: null,
    reminderId: 'd',
    expires: 'never',
  });
  expect(notice(impaired)?.act).toBeUndefined();
  expect(kill(impaired).blocked).toBeTruthy();
  const next = apply(
    state,
    ...kill(state).events,
    { type: 'NightStarted', night: 2 },
    { type: 'DawnReached', night: 2 },
    open,
  );
  expect(kill(next, 'cat').events).toContainEqual({
    type: 'PlayerDied',
    playerId: 'cat',
    cause: 'gnome',
  });
});

it('names the amigo and Gnome only in nominations and keeps them paired if the amigo changes sides', () => {
  const day = apply(setup(), mark, ...dawn, {
    type: 'AlignmentChanged',
    playerId: 'ann',
    alignment: 'evil',
    cause: 'goon',
  });
  expect(notice(day)).toBeUndefined();
  const noms = apply(day, open);
  expect(text(noms)).toMatch(/Ann.*nominated.*Nick.*kill the nominator/);
  expect(text(noms)).toContain('Don’t prompt');
  expect(notice(noms)?.act?.actorId).toBe('nick');
  expect(notice(apply(noms, { type: 'Exiled', playerId: 'nick' }))).toBeUndefined();
});

it('never kills the Bishop when the Storyteller makes the nomination', () => {
  const state = apply(
    setup('sects-and-violets'),
    mark,
    ...dawn,
    open,
    { type: 'PlayerSeated', playerId: 'bo', name: 'Bo', seatIndex: 6 },
    { type: 'CharacterAssigned', playerId: 'bo', characterId: 'bishop' },
    { type: 'TravellerAlignmentSet', playerId: 'bo', alignment: 'good' },
    { type: 'NominationMade', nominationId: 'n', nominatorId: 'bo', nomineeId: 'ann' },
  );
  expect(notice(state)).toBeUndefined();
  expect(kill(state, 'bo').blocked).toBeTruthy();
});

it('only offers the actual nominator before voting and leaves the nomination open', () => {
  const state = apply(setup('sects-and-violets'), mark, ...dawn, open);
  expect(notice(state)?.act).toBeUndefined();
  const nom = apply(state, {
    type: 'NominationMade',
    nominationId: 'n',
    nominatorId: 'ben',
    nomineeId: 'ann',
  });
  expect(notice(nom)?.act?.playerId).toBe('ben');
  expect(kill(nom, 'eve').blocked).toBeTruthy();
  const after = apply(nom, ...kill(nom).events);
  expect(after.players.ben?.alive).toBe(false);
  expect(after.executions).toEqual([]);
  expect(canVote(after, after.nominations[0]!, 'ann')).toBe(true);
  expect(notice(after)).toBeUndefined();
  const voted = apply(nom, {
    type: 'VoteRecorded',
    nominationId: 'n',
    voterId: 'ann',
    voted: true,
  });
  expect(notice(voted)).toBeUndefined();
  expect(kill(voted).blocked).toBeTruthy();
});
