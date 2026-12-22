import { expect, it } from 'vitest';
import { BAD_MOON_RISING, SECTS_AND_VIOLETS, TROUBLE_BREWING } from '../../../data/scripts';
import { noteText } from '../../day/note';
import { dayNotices } from '../../day/notices';
import type { GameState } from '../../model/state';
import { nightContext } from '../../night/brief';
import { resolveChoice } from '../../night/choice';
import { fangGuJumped } from '../../resolution/demonKill';
import { alignmentOf } from '../../selectors/players';
import { openingAnnouncements } from '../../setup/announcements';
import { apply, buildGame, until, type SeatSpec } from '../../testing/builders';
import { nightBehaviour } from '../registry';
import { ivoryBagNote, spiritOfIvory } from './spiritOfIvory';

const add = { type: 'StorytellerCharacterAdded', characterId: 'spiritofivory' } as const;
const remove = { type: 'StorytellerCharacterRemoved', characterId: 'spiritofivory' } as const;
const mixed: SeatSpec[] = [
  ['Fang', 'fanggu'],
  ['Dev', 'devilsadvocate'],
  ['Goon', 'goon'],
  ['Out', 'klutz'],
  ['Other', 'barber'],
  ['Sam', 'snakecharmer'],
  ['Mo', 'monk'],
  ['Pat', 'chef'],
];
const night = () => buildGame(mixed, [add, ...until({ kind: 'night', night: 2 })]);
function choose(state: GameState, actorId: string, target: string) {
  const actor = state.players[actorId]!;
  const n = state.phase.kind === 'night' ? state.phase.night : 2;
  const ctx = nightContext(state, n, actor, () => actorId + '-mark');
  const role = nightBehaviour(actor.characterId!, n);
  if (role?.kind !== 'choose') throw new Error(actorId);
  const result = resolveChoice(ctx, role, [target], {}, null);
  return { ...result, state: apply(state, ...result.events) };
}

it.each([TROUBLE_BREWING, BAD_MOON_RISING, SECTS_AND_VIOLETS])(
  'announces the setup number and cap on $name without giving away the teams',
  (script) => {
    const setup = buildGame(mixed, [add], script.id);
    const read = (s: GameState) =>
      noteText(
        openingAnnouncements(s, script).find((a) => a.character.id === 'spiritofivory')!.words,
        s,
      );
    expect(read(setup)).toMatch(/8 .*2 .*3 /);
    expect(read(setup)).not.toMatch(/Fang|Dev|Goon/);
    expect(
      read(
        apply(setup, {
          type: 'AlignmentChanged',
          playerId: 'goon',
          alignment: 'evil',
          cause: 'goon',
        }),
      ),
    ).toBe(read(setup));
  },
);

it('counts the dead Fang Gu and blocks a second conversion, but the Goon still makes the chooser drunk', () => {
  const jumped = choose(night(), 'fang', 'out').state;
  expect(jumped.players.fang!.alive).toBe(false);
  expect(alignmentOf(jumped.players.out!)).toBe('evil');
  const blocked = choose(jumped, 'dev', 'goon');
  expect(alignmentOf(blocked.state.players.goon!)).toBe('good');
  expect(blocked.events).toEqual([
    expect.objectContaining({
      type: 'ReminderAdded',
      label: 'Drunk',
      playerId: 'dev',
      sourceCharacterId: 'goon',
    }),
    { type: 'TeamChangeBlocked', source: 'spiritofivory', playerIds: ['goon'] },
  ]);
  expect(blocked.summary).toMatch(/Spirit of Ivory.*stays good/);
  expect(blocked.summary).not.toContain('thumbs');
  const day = apply(blocked.state, { type: 'DawnReached', night: 2 });
  const reminder = dayNotices(day).find((n) => n.characterId === 'goon')!;
  expect(noteText(reminder.parts, day)).toMatch(/stays good/);
  expect(alignmentOf(choose(apply(jumped, remove), 'dev', 'goon').state.players.goon!)).toBe(
    'evil',
  );
});

it('at the limit, an attack on a good Outsider kills them without spending the jump', () => {
  const full = choose(night(), 'dev', 'goon').state;
  const blocked = choose(full, 'fang', 'out');
  expect(blocked.state.players.out!.alive).toBe(false);
  expect(blocked.state.players.fang!.alive).toBe(true);
  expect(fangGuJumped(blocked.state)).toBe(false);
  expect(blocked.summary).toMatch(/Spirit of Ivory/);
  expect(fangGuJumped(choose(apply(full, remove), 'fang', 'out').state)).toBe(true);
});

it('allows a jump to an already evil Outsider and highlights only eligible Outsiders', () => {
  const full = choose(night(), 'dev', 'goon').state;
  const role = nightBehaviour('fanggu', 2)!;
  const ctx = nightContext(full, 2, full.players.fang!, () => 'x');
  const highlighted = role.highlights!(ctx).filter((h) => h.label.includes('jump'));
  expect(highlighted.map((h) => h.playerId)).toEqual(['goon']);
  expect(role.notices!(ctx).some((n) => n.text.includes('Spirit of Ivory'))).toBe(true);
  const jumped = choose(full, 'fang', 'goon').state;
  expect(jumped.players.goon!.characterId).toBe('fanggu');
  expect(spiritOfIvory(jumped)).toMatchObject({ evil: 3, full: true });
});

it('lets the Goon turn good again and makes room for another player', () => {
  const first = choose(night(), 'dev', 'goon');
  expect(first.summary).toMatch(/thumbs down/);
  const next = apply(
    first.state,
    { type: 'DawnReached', night: 2 },
    { type: 'NightStarted', night: 3 },
  );
  const good = choose(next, 'mo', 'goon');
  expect(good.summary).toMatch(/thumbs up/);
  expect(spiritOfIvory(good.state)).toMatchObject({ evil: 2, full: false });
  expect(fangGuJumped(choose(good.state, 'fang', 'out').state)).toBe(true);
});

it('allows a Snake Charmer team swap even when there is already an evil Goon', () => {
  const full = choose(night(), 'dev', 'goon').state;
  const swap = choose(full, 'sam', 'fang').state;
  expect(alignmentOf(swap.players.fang!)).toBe('good');
  expect(alignmentOf(swap.players.sam!)).toBe('evil');
  expect(spiritOfIvory(swap)).toEqual(spiritOfIvory(full));
});

it('leaves the bag alone, ignores false registration and counts a starpass as the same team', () => {
  const tb: SeatSpec[] = [
    ['Imp', 'imp'],
    ['Spy', 'spy'],
    ['Rex', 'recluse'],
    ['Mo', 'monk'],
    ['Jo', 'chef'],
    ['Pat', 'mayor'],
    ['Lee', 'slayer'],
    ['Val', 'virgin'],
  ];
  const before = buildGame(tb, [add, ...until({ kind: 'night', night: 2 })]);
  const after = choose(before, 'imp', 'imp').state;
  expect(after.players.spy!.characterId).toBe('imp');
  expect(spiritOfIvory(before)).toMatchObject({ normal: 2, evil: 2, limit: 3, full: false });
  expect(spiritOfIvory(after)).toEqual(spiritOfIvory(before));
  expect(ivoryBagNote(8)).toMatch(/2 .*3\./);
  expect(ivoryBagNote(10)).toMatch(/3 .*4\./);
  expect(ivoryBagNote(13)).toMatch(/4 .*5\./);
});

it('keeps the base count and the limit independent of Traveller teams and departures', () => {
  const withVisitors = buildGame(
    [...mixed, ['Ben', 'bishop', 'evil'], ['Jack', 'judge', 'good']],
    [add],
  );
  expect(spiritOfIvory(withVisitors)).toMatchObject({
    normal: 2,
    evil: 2,
    limit: 3,
    hasTravellers: true,
  });
  expect(spiritOfIvory(apply(withVisitors, { type: 'TravellerLeft', playerId: 'ben' }))).toEqual(
    spiritOfIvory(withVisitors),
  );
  const ten = buildGame([...mixed, ['Ben', 'poisoner'], ['Jack', 'empath']], [add]);
  expect(spiritOfIvory(ten)).toMatchObject({ normal: 3, evil: 3, limit: 4 });
});

it('adding Spirit of Ivory late never reverses earlier changes or adds a second allowance', () => {
  const off = apply(night(), remove);
  expect(spiritOfIvory(off)).toBeNull();
  const alreadyOver = choose(choose(off, 'dev', 'goon').state, 'fang', 'out').state;
  const on = apply(alreadyOver, add);
  expect(spiritOfIvory(on)).toMatchObject({ evil: 4, limit: 3, full: true });
  expect(on.players).toEqual(alreadyOver.players);
  expect(spiritOfIvory(apply(on, remove, add))).toEqual(spiritOfIvory(on));
});
