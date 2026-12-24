import { describe, expect, it } from 'vitest';
import { dayActors, proposeDayAction } from '../../day/actions';
import { dayNotices } from '../../day/notices';
import { noteText } from '../../day/note';
import { gameEventSchema, type GameEvent } from '../../model/events';
import type { GameState } from '../../model/state';
import { detectWin, duskWin, travellerEndgame } from '../../resolution/wins';
import { apply, buildGame, until, type SeatSpec } from '../../testing/builders';
import { die, extra, mark, newId } from '../../testing/snv';

const day = (seats: SeatSpec[], ...extra: GameEvent[]) =>
  buildGame(seats, [...until({ kind: 'day', day: 1 }), { type: 'NominationsOpened' }, ...extra]);
const execute = (s: GameState, playerId: string, answers: Record<string, string> = {}) =>
  proposeDayAction(s, { kind: 'execute', playerId }, answers, newId);
const notes = (s: GameState) =>
  dayNotices(s)
    .filter((n) => n.characterId === 'mayor')
    .map((n) => noteText(n.parts, s))
    .join(' ');

describe('End-of-day counts', () => {
  it('counts a hidden Zombuul for evil, but not the Mayor. A living Traveller still counts for the Mayor', () => {
    const start = day([
      ['Ann', 'zombuul'],
      ['Ben', 'mayor'],
      ['Cat', 'chef'],
      ['Dan', 'monk'],
      ['Eve', 'matron', 'good'],
    ]);
    const first = execute(start, 'ann');
    const after = apply(start, ...first.events);
    expect(after.players.ann?.registersDead).toBe(true);
    expect(duskWin(after, 1)).toBeNull();
    const next = apply(
      after,
      { type: 'NightStarted', night: 2 },
      { type: 'DawnReached', night: 2 },
      { type: 'NominationsOpened' },
    );
    expect(duskWin(next, 2)).toBeNull();
    const three = apply(
      next,
      ...proposeDayAction(next, { kind: 'exile', playerId: 'eve' }, { support: 'yes' }, newId)
        .events,
    );
    expect(duskWin(three, 2)?.winner).toBe('good');
    expect(notes(three)).toMatch(/good wins/i);
    expect(duskWin(apply(three, mark('ben', 'Poisoned', 'poisoner')), 2)).toBeNull();
    // The public count stays three, but the Zombuul cannot misregister to the Mayor.
    expect(duskWin(apply(three, mark('ann', 'Poisoned', 'poisoner')), 2)).toBeNull();
    const two = apply(three, die('dan'));
    expect(travellerEndgame(two)?.finalThree).toBe(true);
    expect(detectWin(two)).toBeNull();
    expect(duskWin(two, 2)).toBeNull();
    expect(notes(two)).not.toMatch(/good wins/i);
    expect(detectWin(apply(two, die('cat')))?.winner).toBe('evil');
    expect(detectWin(apply(two, die('ann')))?.winner).toBe('good');
  });
  it('does not promise that evil loses when a poisoned Saint dies in final three', () => {
    const s = day(
      [
        ['Ann', 'imp'],
        ['Ben', 'saint'],
        ['Cat', 'poisoner'],
        ['Dan', 'barista', 'good'],
      ],
      mark('ben', 'Poisoned', 'poisoner', 'cat'),
    );
    const p = execute(s, 'ben');
    expect(p.win?.winner).toBe('evil');
    expect(p.win?.reason).toMatch(/2 non-Travellers/);
    expect(p.lines.map((l) => l.text).join(' ')).not.toMatch(/evil doesn't win/);
  });
});
it('uses the Revolutionary pair’s false alignment for just one choice, leaving their real teams unchanged', () => {
  const s = buildGame(
    [
      ['Ann', 'imp'],
      ['Ben', 'klutz'],
      ['Cat', 'recluse'],
      ['Dan', 'monk'],
      ['Eve', 'moonchild'],
      ['Fin', 'chef'],
    ],
    [
      extra('revolutionary'),
      { type: 'RevolutionariesPaired', playerIds: ['cat', 'dan'] },
      ...until({ kind: 'day', day: 1 }),
      die('ben'),
      die('eve'),
    ],
  );
  const klutz = { kind: 'klutz', klutzId: 'ben', chosenId: 'dan' } as const;
  const moon = { kind: 'moonchild', moonchildId: 'eve', chosenId: 'dan' } as const;
  expect(proposeDayAction(s, klutz, {}, newId).decisions.map((d) => d.id)).toEqual([
    'revolutionary',
  ]);
  expect(proposeDayAction(s, klutz, { revolutionary: 'use' }, newId).win?.winner).toBe('evil');
  const normal = proposeDayAction(s, { ...moon, chosenId: 'cat' }, { register: 'no' }, newId);
  expect(apply(s, ...normal.events).revolutionaryUse).toBeFalsy();
  const p = proposeDayAction(s, moon, { revolutionary: 'use' }, newId);
  expect(p.events).toContainEqual(expect.objectContaining({ type: 'MoonchildChose', good: false }));
  const spent = apply(s, ...p.events);
  expect(spent.revolutionaryUse).toMatchObject({ playerId: 'dan', alignment: 'evil' });
  expect(spent.players.dan?.alignmentOverride).toBeFalsy();
  const follow = proposeDayAction(spent, klutz, { revolutionary: 'use' }, newId);
  expect(follow.win).toBeNull();
  expect(follow.decisions).toEqual([]);
});

describe('Klutz choice on a mixed sheet', () => {
  const game = () =>
    day(
      [
        ['Ann', 'imp'],
        ['Ben', 'klutz'],
        ['Cat', 'recluse'],
        ['Dan', 'spy'],
        ['Eve', 'poisoner'],
      ],
      die('ben'),
    );
  const choose = (s: GameState, chosenId: string, register?: string) =>
    proposeDayAction(
      s,
      { kind: 'klutz', klutzId: 'ben', chosenId },
      register ? { register } : {},
      newId,
    );
  it.each(['cat', 'dan'])(
    'waits for registration for %s, saves it through replay and spends the choice only once',
    (id) => {
      const s = game();
      const ask = choose(s, id);
      expect(ask.decisions.map((d) => d.id)).toEqual(['register']);
      expect(ask.events).toEqual([]);
      expect(ask.win).toBeNull();
      const safe = choose(s, id, 'yes');
      expect(safe.win).toBeNull();
      const events = safe.events.map((e) => gameEventSchema.parse(e));
      expect(events[0]).toMatchObject({ type: 'KlutzChose', good: true });
      expect(dayActors(apply(s, ...events)).klutz).toBeNull();
      const loss = choose(s, id, 'no');
      expect(loss.win?.winner).toBe('evil');
      expect(loss.win?.reason).toContain('counted as evil');
      expect(loss.events[0]).toMatchObject({ type: 'KlutzChose', good: false });
    },
  );
  it('does not use a false registration for a poisoned target or ask for an impaired Klutz', () => {
    const poisoned = (id: string) => apply(game(), mark(id, 'Poisoned', 'poisoner', 'eve'));
    expect(choose(poisoned('cat'), 'cat', 'no').win).toBeNull();
    expect(choose(poisoned('dan'), 'dan', 'yes').win?.winner).toBe('evil');
    const p = choose(poisoned('ben'), 'dan', 'no');
    expect(p.decisions).toEqual([]);
    expect(p.win).toBeNull();
    expect(p.events[0]).not.toHaveProperty('good');
    expect(
      gameEventSchema.parse({ type: 'KlutzChose', klutzId: 'ben', chosenId: 'cat' }),
    ).not.toHaveProperty('good');
  });
});
describe('Nomination timing', () => {
  const seats: SeatSpec[] = [
    ['Ann', 'virgin'],
    ['Ben', 'chef'],
    ['Cat', 'imp'],
    ['Dan', 'witch'],
    ['Eve', 'undertaker'],
  ];
  const curse = mark('ben', 'Cursed', 'witch', 'dan');
  const nominate = (s: GameState) =>
    proposeDayAction(s, { kind: 'virgin', virginId: 'ann', nominatorId: 'ben' }, {}, newId);
  it.each([false, true])(
    'records a curse death and a separate execution only once (nomination recorded: %s)',
    (tracks) => {
      const before = day(seats, curse);
      const s = tracks
        ? buildGame(seats, [
            extra('bootlegger'),
            { type: 'BootleggerSet', choices: { characterIds: ['towncrier', 'witch'], rules: [] } },
            ...until({ kind: 'day', day: 1 }),
            { type: 'NominationsOpened' },
            curse,
            { type: 'NominationMade', nominationId: 'n', nominatorId: 'ben', nomineeId: 'ann' },
          ])
        : before;
      const first = proposeDayAction(s, { kind: 'witch', playerId: 'ben' }, {}, newId);
      const dead = apply(s, ...first.events);
      const p = nominate(dead);
      expect(p.blocked).toBeUndefined();
      expect(p.lines.map((l) => l.text).join(' ')).toMatch(/already dead/);
      const end = apply(dead, ...p.events);
      expect(end.executions).toEqual([{ playerId: 'ben', day: 1, died: false }]);
      expect(end.deaths.map((d) => d.cause)).toEqual(['witch']);
      expect(apply(s, ...nominate(s).events).deaths.map((d) => d.cause)).toEqual(['execution']);
      expect(nominate(apply(before, die('ben'))).blocked).toBeTruthy();
    },
  );
  it('ends the curse when the Zombuul first appears dead, even if someone joins later', () => {
    const s = day(
      [
        ['Ann', 'virgin'],
        ['Ben', 'chef'],
        ['Cat', 'zombuul'],
        ['Dan', 'witch'],
      ],
      curse,
    );
    const after = apply(s, { type: 'PlayerSeemedToDie', playerId: 'cat', cause: 'other' });
    expect(dayActors(after).cursed).toEqual([]);
    const back = apply(
      after,
      { type: 'PlayerSeated', playerId: 'max', name: 'Max', seatIndex: 3 },
      { type: 'CharacterAssigned', playerId: 'max', characterId: 'bishop' },
      { type: 'TravellerAlignmentSet', playerId: 'max', alignment: 'evil' },
    );
    expect(dayActors(back).cursed).toEqual([]);
  });
});
