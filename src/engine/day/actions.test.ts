import { describe, expect, it } from 'vitest';
import type { GameEvent } from '../model/events';
import type { GameState } from '../model/state';
import type { Answers } from '../resolution/decisions';
import { mayorWin } from '../resolution/wins';
import { abilityUsed } from '../selectors/status';
import { apply, buildGame, until, type SeatSpec } from '../testing/builders';
import { dayActors, dayIsOver, proposeDayAction, type DayAction } from './actions';
import { dayNotices } from './notices';

let ids = 0;
const newId = () => `r${++ids}`;

/** 8 players + an evil Traveller, on day 1. */
const GAME: SeatSpec[] = [
  ['Zoe', 'imp'],
  ['Alex', 'scarletwoman'],
  ['Luca', 'virgin'],
  ['Mia', 'chef'],
  ['Ben', 'slayer'],
  ['Sam', 'saint'],
  ['Rae', 'recluse'],
  ['Kai', 'spy'],
  ['Tom', 'gunslinger', 'evil'],
];

const day1 = (seats: SeatSpec[] = GAME, extra: GameEvent[] = []) =>
  buildGame(seats, [...until({ kind: 'day', day: 1 }), ...extra]);

const poison = (playerId: string): GameEvent => ({
  type: 'ReminderAdded',
  reminderId: `p-${playerId}`,
  playerId,
  label: 'Poisoned',
  sourceCharacterId: 'poisoner',
  sourcePlayerId: null,
  expires: 'dusk',
});

const propose = (state: GameState, action: DayAction, answers: Answers = {}) =>
  proposeDayAction(state, action, answers, newId);

/** Proposes and records an action (answering any questions), returning the new state. */
const act = (state: GameState, action: DayAction, answers: Answers = {}) =>
  apply(state, ...propose(state, action, answers).events);

const kill = (...playerIds: string[]): GameEvent[] =>
  playerIds.map((playerId) => ({ type: 'PlayerDied', playerId, cause: 'other' }));

describe('executions', () => {
  it('executes and kills a living player, once a day', () => {
    const state = act(day1(), { kind: 'execute', playerId: 'mia' });
    expect(state.players.mia!.alive).toBe(false);
    expect(state.executions).toEqual([{ day: 1, playerId: 'mia', died: true }]);
    expect(propose(state, { kind: 'execute', playerId: 'luca' }).blocked).toMatch(
      /already executed today/,
    );
  });

  it('executing a dead player counts as the execution, but nobody dies', () => {
    const state = day1(GAME, kill('mia'));
    const proposal = propose(state, { kind: 'execute', playerId: 'mia' });
    expect(proposal.lines[0]!.text).toMatch(/already dead/);
    const after = apply(state, ...proposal.events);
    expect(after.executions).toEqual([{ day: 1, playerId: 'mia', died: false }]);
    expect(after.deaths).toHaveLength(1);
  });

  it("Travellers can't be executed, only exiled", () => {
    expect(propose(day1(), { kind: 'execute', playerId: 'tom' }).blocked).toMatch(/exiled/);
    const exiled = act(day1(), { kind: 'exile', playerId: 'tom' }, { support: 'yes' });
    expect(exiled.players.tom!.alive).toBe(false);
    expect(exiled.executions).toEqual([]);
  });

  it('the Saint executed while sober loses the game for good', () => {
    expect(propose(day1(), { kind: 'execute', playerId: 'sam' }).win).toEqual({
      winner: 'evil',
      reason: 'The Saint (Sam) was executed.',
    });
  });

  it('a poisoned Saint executed does not lose the game ⚠', () => {
    const proposal = propose(day1(GAME, [poison('sam')]), { kind: 'execute', playerId: 'sam' });
    expect(proposal.win).toBeNull();
    expect(proposal.lines.map((l) => l.text).join(' ')).toMatch(/Saint’s ability has no effect/);
  });

  it('the Scapegoat may be executed instead (Storyteller asked) ★', () => {
    const seats = GAME.map((s): SeatSpec => (s[0] === 'Tom' ? ['Tom', 'scapegoat', 'good'] : s));
    const pending = propose(day1(seats), { kind: 'execute', playerId: 'mia' });
    expect(pending.decisions.map((d) => d.id)).toEqual(['scapegoat']);
    expect(pending.events).toEqual([]);
    const state = act(day1(seats), { kind: 'execute', playerId: 'mia' }, { scapegoat: 'yes' });
    expect(state.players.tom!.alive).toBe(false);
    expect(state.players.mia!.alive).toBe(true);
  });
});

describe('the Demon dying by day', () => {
  it('the Scarlet Woman becomes the Imp with 5 or more alive', () => {
    // 8 alive (not counting Tom, the Traveller).
    const state = act(day1(), { kind: 'execute', playerId: 'zoe' });
    expect(state.players.alex!.characterId).toBe('imp');
    expect(state.characterChanges[0]).toMatchObject({ playerId: 'alex', cause: 'scarletwoman' });
  });

  it('exactly 5 alive is enough; 4 is not ⚠', () => {
    const five = day1(GAME, kill('mia', 'ben', 'sam'));
    const atFive = propose(five, { kind: 'execute', playerId: 'zoe' });
    expect(atFive.win).toBeNull();
    expect(atFive.events.some((e) => e.type === 'CharacterChanged')).toBe(true);

    const four = day1(GAME, kill('mia', 'ben', 'sam', 'luca'));
    const atFour = propose(four, { kind: 'execute', playerId: 'zoe' });
    expect(atFour.events.some((e) => e.type === 'CharacterChanged')).toBe(false);
    expect(atFour.win).toEqual({ winner: 'good', reason: 'The Demon is dead.' });
  });

  it("Travellers don't count towards the Scarlet Woman's 5", () => {
    // Zoe, Alex, Luca, Mia alive + Tom (Traveller): only 4 count.
    const state = day1(GAME, kill('ben', 'sam', 'rae', 'kai'));
    expect(propose(state, { kind: 'execute', playerId: 'zoe' }).win?.winner).toBe('good');
  });

  it('a poisoned Scarlet Woman does not take over', () => {
    const proposal = propose(day1(GAME, [poison('alex')]), { kind: 'execute', playerId: 'zoe' });
    expect(proposal.win?.winner).toBe('good');
  });
});

describe('the Slayer', () => {
  it('kills the Demon, and the shot is used up', () => {
    const state = act(day1(), { kind: 'slayer', slayerId: 'ben', targetId: 'zoe' });
    expect(state.players.zoe!.alive).toBe(false);
    expect(state.deaths.at(-1)).toMatchObject({ playerId: 'zoe', cause: 'slayer' });
    expect(abilityUsed(state, 'ben', 'slayer')).toBe(true);
    expect(dayActors(state).slayers).toEqual([]);
  });

  it('missing still uses the shot', () => {
    const state = act(day1(), { kind: 'slayer', slayerId: 'ben', targetId: 'mia' });
    expect(state.players.mia!.alive).toBe(true);
    expect(abilityUsed(state, 'ben', 'slayer')).toBe(true);
  });

  it('asks whether the Recluse registers as the Demon ★', () => {
    const action: DayAction = { kind: 'slayer', slayerId: 'ben', targetId: 'rae' };
    expect(propose(day1(), action).decisions[0]!.id).toBe('register');
    expect(act(day1(), action, { register: 'yes' }).players.rae!.alive).toBe(false);
    expect(act(day1(), action, { register: 'no' }).players.rae!.alive).toBe(true);
  });

  it('a poisoned or Drunk Slayer does nothing, but the shot is used up ⚠', () => {
    const poisoned = act(day1(GAME, [poison('ben')]), {
      kind: 'slayer',
      slayerId: 'ben',
      targetId: 'zoe',
    });
    expect(poisoned.players.zoe!.alive).toBe(true);
    expect(abilityUsed(poisoned, 'ben', 'slayer')).toBe(true);

    const seats = GAME.map((s): SeatSpec => (s[0] === 'Ben' ? ['Ben', 'drunk', 'slayer'] : s));
    expect(dayActors(day1(seats)).slayers[0]?.id).toBe('ben');
    const drunk = act(day1(seats), { kind: 'slayer', slayerId: 'ben', targetId: 'zoe' });
    expect(drunk.players.zoe!.alive).toBe(true);
    expect(dayActors(drunk).slayers).toEqual([]);
  });
});

describe('the Virgin', () => {
  it('executes a Townsfolk nominator immediately', () => {
    const state = act(day1(), { kind: 'virgin', virginId: 'luca', nominatorId: 'mia' });
    expect(state.executions).toEqual([{ day: 1, playerId: 'mia', died: true }]);
    expect(abilityUsed(state, 'luca', 'virgin')).toBe(true);
  });

  it('asks whether the Spy registers as a Townsfolk ★', () => {
    const action: DayAction = { kind: 'virgin', virginId: 'luca', nominatorId: 'kai' };
    expect(propose(day1(), action).decisions[0]!.id).toBe('register');
    expect(act(day1(), action, { register: 'yes' }).players.kai!.alive).toBe(false);
  });

  it('does nothing for the Drunk, and is still used up ⚠', () => {
    const seats = GAME.map((s): SeatSpec => (s[0] === 'Mia' ? ['Mia', 'drunk', 'chef'] : s));
    const state = act(day1(seats), { kind: 'virgin', virginId: 'luca', nominatorId: 'mia' });
    expect(state.players.mia!.alive).toBe(true);
    expect(abilityUsed(state, 'luca', 'virgin')).toBe(true);
  });

  it('a poisoned Virgin does nothing, and is still used up ⚠', () => {
    const state = act(day1(GAME, [poison('luca')]), {
      kind: 'virgin',
      virginId: 'luca',
      nominatorId: 'mia',
    });
    expect(state.players.mia!.alive).toBe(true);
    expect(abilityUsed(state, 'luca', 'virgin')).toBe(true);
  });

  it("a dead player's nomination doesn't count", () => {
    const proposal = propose(day1(GAME, kill('mia')), {
      kind: 'virgin',
      virginId: 'luca',
      nominatorId: 'mia',
    });
    expect(proposal.blocked).toMatch(/dead can't nominate/);
  });
});

describe('win checks', () => {
  it('evil wins with 2 alive, even with a Traveller still alive', () => {
    // Zoe, Alex, Mia alive (and Tom, a Traveller): executing Mia leaves 2.
    const state = day1(GAME, kill('luca', 'ben', 'sam', 'rae', 'kai'));
    expect(propose(state, { kind: 'execute', playerId: 'mia' }).win).toMatchObject({
      winner: 'evil',
    });
  });

  it('the Gunslinger can kill the Demon', () => {
    const proposal = propose(day1(GAME, kill('mia', 'ben', 'sam', 'luca')), {
      kind: 'gunslinger',
      gunslingerId: 'tom',
      targetId: 'zoe',
    });
    expect(proposal.win?.winner).toBe('good');
  });

  it('the Mayor wins at dusk with 3 alive and no execution (Travellers count)', () => {
    const seats = GAME.map((s): SeatSpec => (s[0] === 'Mia' ? ['Mia', 'mayor'] : s));
    // Zoe, Mia and Tom (a Traveller) alive.
    const state = day1(seats, kill('alex', 'luca', 'ben', 'sam', 'rae', 'kai'));
    expect(mayorWin(state, 1)?.winner).toBe('good');
    const poisoned = day1(seats, [
      ...kill('alex', 'luca', 'ben', 'sam', 'rae', 'kai'),
      poison('mia'),
    ]);
    expect(mayorWin(poisoned, 1)).toBeNull();

    // Zoe, Mia, Kai and Tom alive: exiling Tom isn't an execution, so the Mayor still wins.
    const four = day1(seats, kill('alex', 'luca', 'ben', 'sam', 'rae'));
    expect(mayorWin(four, 1)).toBeNull();
    expect(
      mayorWin(act(four, { kind: 'exile', playerId: 'tom' }, { support: 'yes' }), 1)?.winner,
    ).toBe('good');
    expect(mayorWin(act(four, { kind: 'execute', playerId: 'kai' }), 1)).toBeNull();
  });
});

describe('the day ends with its execution', () => {
  const seats: SeatSpec[] = [
    ['Zoe', 'imp'],
    ['Mia', 'chef'],
    ['Sam', 'empath'],
    ['Ben', 'slayer'],
    ['Tom', 'poisoner'],
  ];
  const executed = (playerId: string): GameEvent => ({ type: 'Executed', playerId });

  it('is over once someone is executed, not before', () => {
    expect(dayIsOver(buildGame(seats, until({ kind: 'day', day: 1 })))).toBe(false);
    expect(dayIsOver(buildGame(seats, [...until({ kind: 'day', day: 1 }), executed('mia')]))).toBe(
      true,
    );
  });

  it('other deaths by day don’t end it', () => {
    const shot: GameEvent = { type: 'PlayerDied', playerId: 'tom', cause: 'slayer' };
    expect(dayIsOver(buildGame(seats, [...until({ kind: 'day', day: 1 }), shot]))).toBe(false);
  });

  it('with a working Butcher, after the second execution', () => {
    const withButcher: SeatSpec[] = [...seats, ['Bo', 'butcher', 'good']];
    const day1 = until({ kind: 'day', day: 1 });
    expect(dayIsOver(buildGame(withButcher, [...day1, executed('mia')]))).toBe(false);
    expect(dayIsOver(buildGame(withButcher, [...day1, executed('mia'), executed('sam')]))).toBe(
      true,
    );
  });

  it.each(['trouble-brewing', 'bad-moon-rising', 'sects-and-violets'])(
    'offers a Butcher execution and reminder only between executions on %s',
    (script) => {
      const start = buildGame(
        [...seats, ['Nick', 'butcher', 'evil']],
        [
          ...until({ kind: 'day', day: 1 }),
          { type: 'NominationsOpened' },
          { type: 'NominationMade', nominationId: 'a', nominatorId: 'ben', nomineeId: 'mia' },
        ],
        script,
      );
      const reminder = (s: GameState) => dayNotices(s).some((n) => n.characterId === 'butcher');
      expect(reminder(start)).toBe(false);
      expect(dayActors(start).butcher).toBeUndefined();
      // First execution counts even with no death.
      const first = apply(start, { type: 'Executed', playerId: 'mia', survived: true });
      expect(reminder(first)).toBe(true);
      expect(dayActors(first).butcher?.player.name).toBe('Nick');
      expect(dayIsOver(first)).toBe(false);
      const second = act(first, { kind: 'execute', playerId: 'sam' });
      expect(dayIsOver(second)).toBe(true);
      expect(reminder(second)).toBe(false);
      expect(dayActors(second).butcher).toBeUndefined();
      expect(propose(second, { kind: 'execute', playerId: 'ben' }).blocked).toBeTruthy();
      for (const event of [
        poison('nick'),
        ...kill('nick'),
        { type: 'Exiled', playerId: 'nick' } as const,
      ]) {
        const inactive = apply(first, event);
        expect(dayActors(inactive).butcher).toBeUndefined();
        expect(reminder(inactive)).toBe(false);
        expect(dayIsOver(inactive)).toBe(true);
      }
      const tomorrow = apply(
        first,
        { type: 'NightStarted', night: 2 },
        { type: 'DawnReached', night: 2 },
        { type: 'NominationsOpened' },
      );
      expect(dayActors(tomorrow).butcher).toBeUndefined();
      expect(reminder(tomorrow)).toBe(false);
    },
  );
});
