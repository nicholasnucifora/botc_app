import { expect, it } from 'vitest';
import { dayNotices } from '../../day/notices';
import type { GameState } from '../../model/state';
import { apply, buildGame, until, type SeatSpec } from '../../testing/builders';
import { nightBehaviour } from '../registry';
import { nightContext } from '../../night/brief';
import { fiascoAtNight } from './deusExFiasco';
import { canAddExtra } from '../../setup/storytellerChoices';

const seats: SeatSpec[] = [
  ['Ben', 'empath'],
  ['Eve', 'imp'],
  ['Anna', 'fortuneteller'],
  ['Max', 'poisoner'],
  ['Will', 'chef'],
];
const id = 'deusexfiasco';
const add = { type: 'StorytellerCharacterAdded', characterId: id } as const;
const dawn = { type: 'DawnReached', night: 1 } as const;
const first = { type: 'NightStarted', night: 1 } as const;
const notice = (s: GameState) => dayNotices(s).find((n) => n.characterId === id);
const info = (state: GameState, role = 'empath') =>
  fiascoAtNight(
    state,
    nightBehaviour(role, 1),
    nightContext(state, 1, state.players.ben!, () => 'id'),
  );

it.each(['trouble-brewing', 'bad-moon-rising', 'sects-and-violets'])(
  'shares one dismissible Fiasco reminder across discussion, nominations and nights on %s',
  (script) => {
    const setup = buildGame(seats, [add], script);
    const night = apply(setup, first);
    expect(info(night)).toBeTruthy();
    const day = apply(night, dawn);
    expect(notice(day)?.mark).toBeDefined();
    const open = apply(day, { type: 'NominationsOpened' });
    expect(notice(open)?.mark).toBeDefined();
    const done = apply(open, ...notice(open)!.mark!.events(() => ''));
    expect(notice(done)).toBeUndefined();
    expect(done.storytellerCharacters).toContain(id);
    const later = apply(done, { type: 'NightStarted', night: 2 });
    expect(info(later)).toBeNull();
    expect(fiascoAtNight(later, 'dawn')).toBeNull();
    expect(notice(apply(later, { type: 'DawnReached', night: 2 }))).toBeUndefined();
  },
);

it('offers a brief cue at info steps only and can save just the public announcement for dawn', () => {
  const night = buildGame(seats, [add, first]);
  expect(info(night, 'fortuneteller')).toBeTruthy();
  expect(info(night, 'poisoner')).toBeNull();
  const later = apply(night, { type: 'FiascoReminderSet', mode: 'announce' });
  expect(info(later)).toBeNull();
  const publicCue = fiascoAtNight(later, 'dawn')?.text;
  expect(publicCue).toContain('Tell everyone “I made a mistake and corrected it.”');
  expect(publicCue).not.toMatch(/Fiasco|Empath|Ben|deliberate|accident/i);
  expect(notice(apply(later, dawn))?.mark).toBeDefined();
  const done = apply(later, { type: 'FiascoReminderSet', mode: 'hidden' });
  expect(notice(apply(done, dawn))).toBeUndefined();
});

it('allows setup and old logs but does not offer a mid-game addition', () => {
  const setup = buildGame(seats);
  expect(canAddExtra(setup, id)).toBe(true);
  const night = apply(setup, first);
  expect(info(night)).toBeNull();
  const day = apply(night, dawn);
  expect(notice(day)).toBeUndefined();
  expect(canAddExtra(day, id)).toBe(false);
  expect(canAddExtra(day, 'hellslibrarian')).toBe(true);
  const legacy = apply(day, add);
  expect(notice(legacy)).toBeDefined();
  expect(
    notice(apply(legacy, { type: 'StorytellerCharacterRemoved', characterId: id })),
  ).toBeUndefined();
});

it('does not suggest correcting normal misinformation', () => {
  const night = buildGame(seats, [add, ...until({ kind: 'night', night: 2 })]);
  const ctx = nightContext(night, 2, night.players.ben!, () => 'id');
  const ability = nightBehaviour('empath', 2);
  expect(fiascoAtNight(night, ability, { ...ctx, sober: false })).toBeNull();
  expect(fiascoAtNight(night, ability, { ...ctx, falseInfo: true })).toBeNull();
});
