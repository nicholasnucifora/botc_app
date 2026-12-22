import { describe, expect, it } from 'vitest';
import { BAD_MOON_RISING } from '../../../data/scripts';
import { proposeDayAction, type DayAction } from '../../day/actions';
import type { GameEvent } from '../../model/events';
import type { GameState } from '../../model/state';
import type { NightBehaviour } from '../../night/behaviour';
import { chooseCount } from '../../night/behaviour';
import { nightContext } from '../../night/brief';
import { changedTonight, changedTonightNote, resolveChoice } from '../../night/choice';
import { buildNightPlan, wokeForAbility } from '../../night/plan';
import type { Answers } from '../../resolution/decisions';
import { executePlayer, killPlayer } from '../../resolution/kill';
import { detectWin, duskWin } from '../../resolution/wins';
import { asSeenBy, executionOn } from '../../selectors/life';
import { alignmentOf } from '../../selectors/players';
import { abilityWorks } from '../../selectors/status';
import { legalTeamCounts } from '../../setup/counts';
import { apply, buildGame, until, type SeatSpec } from '../../testing/builders';
import { characterModule, nightBehaviour } from '../registry';

let ids = 0;
const newId = () => `r${++ids}`;

/** 10 players, clockwise from Ann. Seat 5 is the Demon (the Zombuul unless changed). */
const SEATS: SeatSpec[] = [
  ['Ann', 'grandmother'],
  ['Ben', 'sailor'],
  ['Cat', 'chambermaid'],
  ['Dan', 'godfather'],
  ['Eve', 'zombuul'],
  ['Fin', 'goon'],
  ['Gus', 'tealady'],
  ['Hal', 'assassin'],
  ['Ivy', 'innkeeper'],
  ['Jo', 'fool'],
];

const seats = (changes: Record<number, string> = {}): SeatSpec[] =>
  SEATS.map(([name, character], i) => [name, changes[i + 1] ?? character]);
const game = (changes: Record<number, string> = {}, extra: GameEvent[] = []) =>
  buildGame(seats(changes), extra, 'bad-moon-rising');
const atNight = (n: number, changes: Record<number, string> = {}, before: GameEvent[] = []) =>
  game(changes, [...until({ kind: 'night', night: n }), ...before]);
const atDay = (n: number, changes: Record<number, string> = {}, before: GameEvent[] = []) =>
  game(changes, [...until({ kind: 'day', day: n }), ...before]);

function behaviour<K extends NightBehaviour['kind']>(id: string, kind: K, night = 2) {
  const b = nightBehaviour(id, night);
  if (b?.kind !== kind) throw new Error(`${id} isn't ${kind}`);
  return b as Extract<NightBehaviour, { kind: K }>;
}

const nightOf = (state: GameState) => (state.phase.kind === 'night' ? state.phase.night : 1);
const ctxFor = (state: GameState, playerId: string) =>
  nightContext(state, nightOf(state), state.players[playerId]!, newId);

/** A player's choice at night, through the same path as the app (the Goon included). */
function chooses(
  state: GameState,
  characterId: string,
  actorId: string,
  choices: string[],
  answers: Answers = {},
  picked: string | null = null,
) {
  const b = behaviour(characterId, 'choose', nightOf(state));
  const ctx = ctxFor(state, actorId);
  return {
    decisions: b.decisions?.(ctx, choices, answers, picked) ?? [],
    outcome: resolveChoice(ctx, b, choices, answers, picked),
  };
}

type Result = { kind: 'choice'; playerIds: string[] } | { kind: 'declined' } | { kind: 'done' };

/** Records a night step as done (effects first, like the app). */
function complete(state: GameState, stepId: string, effects: GameEvent[], result: Result) {
  return apply(state, ...effects, {
    type: 'NightStepCompleted',
    night: nightOf(state),
    stepId,
    result,
  });
}

const planIds = (state: GameState) =>
  buildNightPlan(state, BAD_MOON_RISING, nightOf(state)).map((s) => s.id);
const act = (state: GameState, action: DayAction, answers: Answers = {}) =>
  proposeDayAction(state, action, answers, newId);
const poison = (playerId: string): Extract<GameEvent, { type: 'ReminderAdded' }> => ({
  type: 'ReminderAdded',
  reminderId: `p-${playerId}`,
  playerId,
  label: 'Poisoned',
  sourceCharacterId: 'pukka',
  sourcePlayerId: null,
  expires: 'never',
});

describe('setup', () => {
  it('Godfather: 1 more or 1 fewer Outsider (never neither)', () => {
    expect(legalTeamCounts(9, ['godfather'])).toEqual([
      { townsfolk: 4, outsider: 3, minion: 1, demon: 1 },
      { townsfolk: 6, outsider: 1, minion: 1, demon: 1 },
    ]);
    // With no Outsiders to remove, only +1.
    expect(legalTeamCounts(10, ['godfather'])).toEqual([
      { townsfolk: 6, outsider: 1, minion: 2, demon: 1 },
    ]);
  });

  it('the Lunatic thinks they are the Demon in play', () => {
    const state = game({ 6: 'lunatic', 5: 'po' });
    expect(state.players.fin!.believedCharacterId).toBe('po');
  });
});

describe('protection from death', () => {
  it('Tea Lady: both alive neighbours good, so they can’t die (even executed)', () => {
    // Gus (Tea Lady) sits between Fin (Goon, good) and Hal: make Hal good.
    const state = atDay(1, { 8: 'professor' });
    expect(killPlayer(state, 'fin', 'demon', {}, newId).died).toBe(false);
    const executed = act(state, { kind: 'execute', playerId: 'hal' });
    const day = apply(state, ...executed.events);
    expect(day.players.hal!.alive).toBe(true);
    expect(executionOn(day, 1)).toBeDefined();
    // With an evil neighbour, no protection.
    expect(killPlayer(atDay(1), 'fin', 'demon', {}, newId).died).toBe(true);
  });

  it('the Assassin ignores all protection', () => {
    const state = atNight(2, { 8: 'professor' });
    expect(killPlayer(state, 'fin', 'assassin', {}, newId).died).toBe(true);
    expect(killPlayer(state, 'jo', 'assassin', {}, newId).died).toBe(true);
  });

  it('Fool: the first death doesn’t happen (used up), the second does; drunk, they die', () => {
    let state = atNight(2);
    const first = killPlayer(state, 'jo', 'demon', {}, newId);
    expect(first.died).toBe(false);
    state = apply(state, ...first.events);
    expect(killPlayer(state, 'jo', 'demon', {}, newId).died).toBe(true);
    const drunk = atNight(2, {}, [poison('jo')]);
    expect(killPlayer(drunk, 'jo', 'demon', {}, newId).died).toBe(true);
  });

  it('Sailor: can’t die while sober, even executed; drunk, they can', () => {
    const state = atDay(1);
    expect(apply(state, ...executePlayer(state, 'ben', {}, newId).events).players.ben!.alive).toBe(
      true,
    );
    const drunk = atDay(1, {}, [poison('ben')]);
    expect(apply(drunk, ...executePlayer(drunk, 'ben', {}, newId).events).players.ben!.alive).toBe(
      false,
    );
  });

  it('Innkeeper: 2 safe tonight, ★ 1 of them drunk', () => {
    const state = atNight(2);
    const ask = chooses(state, 'innkeeper', 'ivy', ['ann', 'cat']);
    expect(ask.decisions[0]?.id).toBe('drunk');
    const done = apply(
      state,
      ...chooses(state, 'innkeeper', 'ivy', ['ann', 'cat'], { drunk: 'cat' }).outcome.events,
    );
    expect(abilityWorks(done, 'cat')).toBe(false);
    expect(killPlayer(done, 'ann', 'demon', {}, newId).died).toBe(false);
  });

  it("Devil's Advocate: the chosen player survives tomorrow's execution", () => {
    let state = atNight(2, { 4: 'devilsadvocate' });
    state = apply(state, ...chooses(state, 'devilsadvocate', 'dan', ['cat']).outcome.events);
    state = apply(state, { type: 'DawnReached', night: 2 });
    const day = apply(state, ...act(state, { kind: 'execute', playerId: 'cat' }).events);
    expect(day.players.cat!.alive).toBe(true);
    expect(executionOn(day, 2)).toBeDefined();
  });

  it('★ Pacifist: you decide whether an executed good player dies', () => {
    const state = atDay(1, { 3: 'pacifist' });
    expect(act(state, { kind: 'execute', playerId: 'ann' }).decisions.map((d) => d.id)).toEqual([
      'pacifist',
    ]);
    const spared = act(state, { kind: 'execute', playerId: 'ann' }, { pacifist: 'no' });
    expect(apply(state, ...spared.events).players.ann!.alive).toBe(true);
  });
});

describe('Zombuul', () => {
  it('the apparently dead Zombuul is skipped by both neighbour checks', () => {
    const tea = atDay(1, { 4: 'gossip', 6: 'tealady', 7: 'professor' }, [
      { type: 'PlayerSeemedToDie', playerId: 'eve', cause: 'execution' },
    ]);
    expect(killPlayer(tea, 'dan', 'other', {}, newId).died).toBe(false);
    const mixed = atNight(2, { 4: 'gossip', 6: 'empath', 7: 'professor' }, [
      { type: 'PlayerSeemedToDie', playerId: 'eve', cause: 'execution' },
    ]);
    expect(behaviour('empath', 'number').answer(ctxFor(mixed, 'fin')).truth).toBe(0);
  });

  it('the Chambermaid needs two others who appear alive and the Moonchild cannot choose an apparently dead player', () => {
    const day = atDay(1, { 6: 'moonchild' }, [
      { type: 'PlayerSeemedToDie', playerId: 'eve', cause: 'execution' },
      { type: 'PlayerDied', playerId: 'fin', cause: 'other' },
    ]);
    expect(
      act(day, { kind: 'moonchild', moonchildId: 'fin', chosenId: 'eve' }).blocked,
    ).toBeTruthy();
    const last = buildGame(
      [
        ['Ann', 'chambermaid'],
        ['Ben', 'fool'],
        ['Cat', 'zombuul'],
      ],
      [
        ...until({ kind: 'night', night: 2 }),
        { type: 'PlayerSeemedToDie', playerId: 'cat', cause: 'execution' },
      ],
      'bad-moon-rising',
    );
    expect(buildNightPlan(last, BAD_MOON_RISING, 2).some((s) => s.id === 'chambermaid')).toBe(
      false,
    );
  });

  it('the first death: alive but registers as dead, and the game goes on; the second is real', () => {
    const state = atDay(1);
    const first = act(state, { kind: 'execute', playerId: 'eve' });
    const day = apply(state, ...first.events);
    expect(day.players.eve).toMatchObject({ alive: true, registersDead: true });
    expect(detectWin(day)).toBeNull();
    expect(first.win).toBeNull();
    const later = apply(day, { type: 'NightStarted', night: 2 }, { type: 'DawnReached', night: 2 });
    const second = act(later, { kind: 'execute', playerId: 'eve' });
    expect(second.win?.winner).toBe('good');
  });

  it('only wakes after a day when nobody died', () => {
    expect(planIds(atNight(2))).toContain('zombuul');
    const died = atDay(1, {}, [{ type: 'Executed', playerId: 'ann' }]);
    expect(planIds(apply(died, { type: 'NightStarted', night: 2 }))).not.toContain('zombuul');
  });
});

describe('Pukka', () => {
  it('poisons on night 1; the poisoned player dies at its next step, then is healthy', () => {
    let state = atNight(1, { 5: 'pukka' });
    expect(planIds(state)).toContain('pukka');
    state = apply(state, ...chooses(state, 'pukka', 'eve', ['cat']).outcome.events);
    expect(abilityWorks(state, 'cat')).toBe(false);
    state = apply(state, { type: 'DawnReached', night: 1 }, { type: 'NightStarted', night: 2 });
    const night2 = chooses(state, 'pukka', 'eve', ['ann']).outcome;
    state = apply(state, ...night2.events);
    expect(state.players.cat!.alive).toBe(false);
    expect(abilityWorks(state, 'ann')).toBe(false);
  });

  it('while the Pukka is drunk, the poisoned player doesn’t die', () => {
    let state = atNight(1, { 5: 'pukka' });
    state = apply(state, ...chooses(state, 'pukka', 'eve', ['cat']).outcome.events);
    state = apply(
      state,
      { type: 'DawnReached', night: 1 },
      { type: 'NightStarted', night: 2 },
      { ...poison('eve'), reminderId: 'eve-p', sourceCharacterId: 'snakecharmer' },
    );
    state = apply(state, ...chooses(state, 'pukka', 'eve', ['ann']).outcome.events);
    expect(state.players.cat!.alive).toBe(true);
  });
});

describe('Shabaloth', () => {
  it('kills 2, and ★ may regurgitate one of them the next night', () => {
    let state = atNight(2, { 5: 'shabaloth', 10: 'professor' });
    const kill = chooses(state, 'shabaloth', 'eve', ['ann', 'cat']).outcome;
    state = complete(state, 'shabaloth', kill.events, {
      kind: 'choice',
      playerIds: ['ann', 'cat'],
    });
    expect(state.players.ann!.alive).toBe(false);
    expect(state.players.cat!.alive).toBe(false);
    state = apply(state, { type: 'DawnReached', night: 2 }, { type: 'NightStarted', night: 3 });
    const ask = chooses(state, 'shabaloth', 'eve', ['ben', 'gus']);
    expect(ask.decisions[0]).toMatchObject({ id: 'regurgitate' });
    const night3 = chooses(state, 'shabaloth', 'eve', ['ben', 'jo'], {
      regurgitate: 'ann',
    }).outcome;
    state = apply(state, ...night3.events);
    expect(state.players.ann!.alive).toBe(true);
    expect(state.players.ben!.alive).toBe(true); // the Sailor can't die
  });
});

describe('Po', () => {
  it('choosing no-one charges it: next time it chooses 3', () => {
    let state = atNight(2, { 5: 'po' });
    const po = behaviour('po', 'choose');
    expect(chooseCount(po, ctxFor(state, 'eve'))).toBe(1);
    state = complete(state, 'po', [], { kind: 'declined' });
    state = apply(state, { type: 'DawnReached', night: 2 }, { type: 'NightStarted', night: 3 });
    expect(chooseCount(po, ctxFor(state, 'eve'))).toBe(3);
  });
});

describe('Exorcist', () => {
  it('the chosen Demon is told who the Exorcist is and doesn’t wake; the Pukka’s victim still dies', () => {
    let state = atNight(1, { 3: 'exorcist', 5: 'pukka' });
    state = apply(state, ...chooses(state, 'pukka', 'eve', ['ann']).outcome.events);
    state = apply(state, { type: 'DawnReached', night: 1 }, { type: 'NightStarted', night: 2 });
    state = complete(state, 'exorcist', [], { kind: 'choice', playerIds: ['eve'] });
    const plan = buildNightPlan(state, BAD_MOON_RISING, 2);
    expect(plan.find((s) => s.id === 'pukka')?.asleep).toBe(true);
    expect(plan.find((s) => s.id === 'exorcist-told')?.actorIds).toEqual(['eve']);
    const pukka = behaviour('pukka', 'choose');
    const asleep = pukka.asleep!.resolve(ctxFor(state, 'eve'), {});
    expect(apply(state, ...asleep.events).players.ann!.alive).toBe(false);
  });
});

describe('Goon', () => {
  it('the first chooser is drunk (their ability fails) and the Goon turns to their side', () => {
    let state = atNight(2);
    const kill = chooses(state, 'zombuul', 'eve', ['fin']).outcome;
    state = apply(state, ...kill.events);
    expect(state.players.fin!.alive).toBe(true);
    expect(alignmentOf(state.players.fin!)).toBe('evil');
    expect(abilityWorks(state, 'eve')).toBe(false);
    // The next player to choose the Goon tonight isn't affected.
    const second = chooses(state, 'innkeeper', 'ivy', ['fin', 'ann'], { drunk: 'ann' }).outcome;
    expect(second.events.some((e) => e.type === 'AlignmentChanged')).toBe(false);
  });
});

describe('Lunatic', () => {
  it('wakes before the Demon; the Demon is told who they chose', () => {
    let state = atNight(2, { 6: 'lunatic' });
    expect(planIds(state).indexOf('lunatic')).toBeLessThan(planIds(state).indexOf('zombuul'));
    const lunatic = chooses(state, 'lunatic', 'fin', ['ann']).outcome;
    expect(lunatic.events).toEqual([]);
    state = complete(state, 'lunatic', lunatic.events, { kind: 'choice', playerIds: ['ann'] });
    const told = buildNightPlan(state, BAD_MOON_RISING, 2).find((s) => s.id === 'lunatic-told');
    expect(told?.actorIds).toEqual(['eve']);
    expect(told?.message).toContain('Ann');
  });

  it('gets made-up Demon info on night 1', () => {
    const state = atNight(1, { 6: 'lunatic' });
    expect(planIds(state)).toContain('lunatic');
    expect(behaviour('lunatic', 'fakeDemonInfo', 1).minions(ctxFor(state, 'fin'))).toBe(2);
  });
});

describe('Mastermind', () => {
  it('executing the last Demon at three gives the final two an extra day, with or without Travellers', () => {
    for (const visitors of [[], [['Ted', 'thief', 'good'] as SeatSpec]]) {
      const state = buildGame(
        [['Eve', 'po'], ['Max', 'mastermind'], ['Jo', 'fool'], ...visitors],
        until({ kind: 'day', day: 1 }),
        'bad-moon-rising',
      );
      const execution = act(state, { kind: 'execute', playerId: 'eve' });
      expect(execution.win).toBeNull();
      const night = apply(state, ...execution.events, { type: 'NightStarted', night: 2 });
      expect(detectWin(night)).toBeNull();
      expect(planIds(night)).not.toContain('po');
      const day = apply(night, { type: 'DawnReached', night: 2 });
      expect(detectWin(day)).toBeNull();
      expect(duskWin(day, 2)?.winner).toBe('good');
      expect(act(day, { kind: 'execute', playerId: 'max' }).win?.winner).toBe('good');
      const spared = act(day, { kind: 'execute', playerId: 'jo' });
      expect(apply(day, ...spared.events).players.jo?.alive).toBe(true);
      expect(spared.win?.winner).toBe('evil');
    }
  });
  it('the extra day only starts when the execution would otherwise end the game', () => {
    const state = atDay(1, { 4: 'eviltwin', 5: 'po', 8: 'mastermind' }, [
      { type: 'TwinChosen', playerId: 'ann' },
    ]);
    const execution = act(state, { kind: 'execute', playerId: 'eve' });
    expect(execution.win).toBeNull();
    expect(apply(state, ...execution.events).mastermind).toBeNull();
  });
  it('the Zombuul must really die before the extra day starts', () => {
    const day = buildGame(
      [
        ['Eve', 'zombuul'],
        ['Max', 'mastermind'],
        ['Jo', 'fool'],
      ],
      until({ kind: 'day', day: 1 }),
      'bad-moon-rising',
    );
    const first = apply(day, ...act(day, { kind: 'execute', playerId: 'eve' }).events);
    expect(first.mastermind).toBeNull();
    const tomorrow = apply(
      first,
      { type: 'NightStarted', night: 2 },
      { type: 'DawnReached', night: 2 },
    );
    const second = act(tomorrow, { kind: 'execute', playerId: 'eve' });
    expect(second.win).toBeNull();
    expect(apply(tomorrow, ...second.events).mastermind).toEqual({ day: 2 });
  });
  it('the Demon’s execution doesn’t end the game; the next day decides', () => {
    const state = atDay(1, { 8: 'mastermind', 5: 'po' });
    const executed = act(state, { kind: 'execute', playerId: 'eve' });
    expect(executed.win).toBeNull();
    let day = apply(state, ...executed.events);
    expect(day.mastermind).toEqual({ day: 1 });
    expect(detectWin(day)).toBeNull();
    day = apply(day, { type: 'NightStarted', night: 2 }, { type: 'DawnReached', night: 2 });
    expect(act(day, { kind: 'execute', playerId: 'ann' }).win?.winner).toBe('evil');
    expect(act(day, { kind: 'execute', playerId: 'dan' }).win?.winner).toBe('good');
    expect(duskWin(day, 2)?.winner).toBe('good');
  });
});

describe('Minstrel', () => {
  it('a Minion executed: everyone else (not Travellers) is drunk until dusk tomorrow', () => {
    let state = atDay(1, { 3: 'minstrel' });
    state = apply(state, ...act(state, { kind: 'execute', playerId: 'dan' }).events);
    expect(abilityWorks(state, 'ann')).toBe(false);
    expect(abilityWorks(state, 'cat')).toBe(true);
    state = apply(state, { type: 'NightStarted', night: 2 }, { type: 'DawnReached', night: 2 });
    expect(abilityWorks(state, 'ann')).toBe(false);
    state = apply(state, { type: 'NightStarted', night: 3 });
    expect(abilityWorks(state, 'ann')).toBe(true);
  });
});

describe('Grandmother', () => {
  it('if the Demon kills the grandchild, the Grandmother dies too (not by execution)', () => {
    let state = atNight(1);
    state = apply(state, {
      type: 'NightStepCompleted',
      night: 1,
      stepId: 'grandmother',
      result: { kind: 'players', playerIds: ['cat'] },
    });
    state = apply(state, { type: 'DawnReached', night: 1 }, { type: 'NightStarted', night: 2 });
    const kill = chooses(state, 'zombuul', 'eve', ['cat']).outcome;
    expect(apply(state, ...kill.events).players.ann!.alive).toBe(false);
    const day = apply(state, { type: 'DawnReached', night: 2 });
    const executed = apply(day, ...act(day, { kind: 'execute', playerId: 'cat' }).events);
    expect(executed.players.ann!.alive).toBe(true);
  });
});

describe('Courtier', () => {
  it('the chosen character is drunk for 3 nights and 3 days', () => {
    let state = atNight(1, { 3: 'courtier' });
    state = apply(state, ...chooses(state, 'courtier', 'cat', [], {}, 'innkeeper').outcome.events);
    for (let n = 1; n <= 3; n++) {
      expect(abilityWorks(state, 'ivy')).toBe(false);
      state = apply(state, { type: 'DawnReached', night: n });
      expect(abilityWorks(state, 'ivy')).toBe(false);
      state = apply(state, { type: 'NightStarted', night: n + 1 });
    }
    expect(abilityWorks(state, 'ivy')).toBe(true);
  });
});

describe('Professor', () => {
  it('brings back a dead Townsfolk with their ability; a non-Townsfolk stays dead', () => {
    let state = atNight(2, { 3: 'professor' }, [
      { type: 'PlayerDied', playerId: 'ivy', cause: 'other' },
      { type: 'PlayerDied', playerId: 'fin', cause: 'other' },
    ]);
    const back = chooses(state, 'professor', 'cat', ['ivy']).outcome;
    expect(apply(state, ...back.events).players.ivy!.alive).toBe(true);
    state = apply(state, ...chooses(state, 'professor', 'cat', ['fin']).outcome.events);
    expect(state.players.fin!.alive).toBe(false);
  });
});

describe('Gossip, Moonchild, Godfather', () => {
  it('★ Gossip: a true statement means you choose who dies tonight', () => {
    const state = apply(
      atDay(1, { 3: 'gossip' }),
      { type: 'DayFlagSet', flag: 'gossipTrue', value: true },
      { type: 'NightStarted', night: 2 },
    );
    expect(planIds(state)).toContain('gossip');
    const gossip = behaviour('gossip', 'decide');
    const outcome = gossip.resolve(ctxFor(state, 'cat'), { victim: 'ann' });
    expect(apply(state, ...outcome.events).players.ann!.alive).toBe(false);
  });

  it('Moonchild: a good chosen player dies that night', () => {
    let state = atDay(1, { 6: 'moonchild' }, [{ type: 'Executed', playerId: 'fin' }]);
    state = apply(
      state,
      ...act(state, { kind: 'moonchild', moonchildId: 'fin', chosenId: 'cat' }).events,
    );
    state = apply(state, { type: 'NightStarted', night: 2 });
    expect(planIds(state)).toContain('moonchild');
    const outcome = behaviour('moonchild', 'decide').resolve(ctxFor(state, 'fin'), {});
    expect(apply(state, ...outcome.events).players.cat!.alive).toBe(false);
  });

  it('Godfather: wakes to kill only after an Outsider died today', () => {
    expect(planIds(atNight(2))).not.toContain('godfather');
    const died = atDay(1, { 6: 'moonchild' }, [{ type: 'Executed', playerId: 'fin' }]);
    expect(planIds(apply(died, { type: 'NightStarted', night: 2 }))).toContain('godfather');
  });
});

describe('info and choices', () => {
  it('a resurrected Grandmother gets a new starting clue and the Fibbin stays spent', () => {
    const state = atNight(2, { 8: 'professor' }, [
      {
        type: 'ReminderAdded',
        reminderId: 'fib',
        sourcePlayerId: null,
        sourceCharacterId: 'fibbin',
        playerId: 'ann',
        expires: 'never',
        label: 'No Ability',
      },
      { type: 'PlayerDied', playerId: 'ann', cause: 'other' },
    ]);
    const outcome = chooses(state, 'professor', 'hal', ['ann']).outcome;
    const back = complete(state, 'professor', outcome.events, {
      kind: 'choice',
      playerIds: ['ann'],
    });
    expect(back.players.ann?.alive).toBe(true);
    expect(planIds(back)).toContain('grandmother');
    expect(back.reminders.some((r) => r.id === 'fib')).toBe(true);
  });
  it('Chambermaid counts a shown Godfather card even after a swap, but ignores skipped cards and starting evil info', () => {
    const initial = atNight(1);
    const plan = buildNightPlan(initial, BAD_MOON_RISING, 1);
    const godfather = plan.find((step) => step.id === 'godfather')!;
    expect(wokeForAbility(initial, godfather, 1)).toBe('dan');
    expect(wokeForAbility(initial, godfather, 1, true)).toBeNull();
    expect(
      wokeForAbility(
        initial,
        plan.find((step) => step.id === 'minioninfo')!,
        1,
      ),
    ).toBeNull();
    const shown = apply(
      initial,
      {
        type: 'NightStepCompleted',
        night: 1,
        stepId: 'minioninfo',
        result: { kind: 'done' },
        wokePlayerId: null,
      },
      {
        type: 'NightStepCompleted',
        night: 1,
        stepId: 'godfather',
        result: { kind: 'done' },
        wokePlayerId: 'dan',
      },
      { type: 'CharacterChanged', playerId: 'dan', characterId: 'witch', cause: 'pithag' },
    );
    expect(chooses(shown, 'chambermaid', 'cat', ['dan', 'hal']).outcome.number?.truth).toBe(1);
    const skipped = apply(atNight(1), {
      type: 'NightStepCompleted',
      night: 1,
      stepId: 'godfather',
      result: { kind: 'done' },
      wokePlayerId: null,
    });
    expect(chooses(skipped, 'chambermaid', 'cat', ['dan', 'hal']).outcome.number?.truth).toBe(0);
  });

  it('Chambermaid: how many of the 2 woke tonight for their own ability', () => {
    let state = atNight(2);
    state = complete(state, 'innkeeper', [], { kind: 'choice', playerIds: ['ann', 'jo'] });
    const outcome = chooses(state, 'chambermaid', 'cat', ['ivy', 'ann']).outcome;
    expect(outcome.number?.truth).toBe(1);
  });

  it('Gambler: a wrong guess kills them', () => {
    const state = atNight(2, { 3: 'gambler' });
    const wrong = chooses(state, 'gambler', 'cat', ['eve'], {}, 'po').outcome;
    expect(apply(state, ...wrong.events).players.cat!.alive).toBe(false);
    const right = chooses(state, 'gambler', 'cat', ['eve'], {}, 'zombuul').outcome;
    expect(right.events).toEqual([]);
  });

  it('Sailor: ★ you choose who is drunk', () => {
    const state = atNight(2);
    expect(chooses(state, 'sailor', 'ben', ['ann']).decisions[0]?.id).toBe('drunk');
    expect(characterModule('sailor').night).toBeDefined();
  });
});

describe('choosing at night without knowing what happened earlier tonight ⚠', () => {
  it("the Chambermaid's phone shows the Demon's victim alive; choosing them means choosing again", () => {
    const chambermaid = behaviour('chambermaid', 'choose');
    const state = atNight(2, {}, [{ type: 'PlayerDied', playerId: 'ann', cause: 'demon' }]);
    const ctx = ctxFor(state, 'cat');
    const seen = asSeenBy(state, 'cat');
    expect(seen.players.ann!.alive).toBe(true);
    expect(chambermaid.canChoose!({ ...ctx, state: seen }, 'ann')).toBe(true);
    expect(changedTonight(ctx, chambermaid, ['ann', 'ivy'])).toEqual(['ann']);
    expect(changedTonightNote(ctx, ['ann'])).toBe(
      "Ann died earlier tonight, so Cat can't choose them. Ask Cat to choose again: this tells them Ann is dead.",
    );
    // Asked to choose again, they know: Ann shows as dead and can't be chosen.
    const told = asSeenBy(state, 'cat', ['ann']);
    expect(told.players.ann!.alive).toBe(false);
    expect(chambermaid.canChoose!({ ...ctx, state: told }, 'ann')).toBe(false);
  });

  it('deaths before tonight are known: they show as dead, and other choices stand', () => {
    const state = game({}, [
      ...until({ kind: 'day', day: 1 }),
      { type: 'Executed', playerId: 'ann' },
      { type: 'NightStarted', night: 2 },
    ]);
    expect(asSeenBy(state, 'cat').players.ann!.alive).toBe(false);
    expect(
      changedTonight(ctxFor(state, 'cat'), behaviour('chambermaid', 'choose'), ['ben', 'ivy']),
    ).toEqual([]);
  });

  it("the Professor doesn't know who died tonight, or who came back to life", () => {
    const professor = behaviour('professor', 'choose', 3);
    // Night 2: the Shabaloth kills Ann and Ivy. Night 3: it brings Ann back, and Gus dies.
    let state = atNight(2, { 3: 'professor', 5: 'shabaloth' });
    const kill = chooses(state, 'shabaloth', 'eve', ['ann', 'ivy']).outcome;
    state = complete(state, 'shabaloth', kill.events, {
      kind: 'choice',
      playerIds: ['ann', 'ivy'],
    });
    state = apply(state, { type: 'DawnReached', night: 2 }, { type: 'NightStarted', night: 3 });
    const night3 = chooses(state, 'shabaloth', 'eve', ['ben', 'jo'], { regurgitate: 'ann' });
    state = apply(state, ...night3.outcome.events, {
      type: 'PlayerDied',
      playerId: 'gus',
      cause: 'demon',
    });
    expect(state.players.ann!.alive).toBe(true);
    const ctx = ctxFor(state, 'cat');
    const seen = { ...ctx, state: asSeenBy(state, 'cat') };
    expect(professor.canChoose!(seen, 'ivy')).toBe(true);
    expect(professor.canChoose!(seen, 'ann')).toBe(true); // still looks dead
    expect(professor.canChoose!(seen, 'gus')).toBe(false); // still looks alive
    expect(changedTonight(ctx, professor, ['ivy'])).toEqual([]);
    expect(changedTonight(ctx, professor, ['ann'])).toEqual(['ann']);
    expect(changedTonightNote(ctx, ['ann'])).toBe(
      "Ann came back to life earlier tonight, so Cat can't choose them. Ask Cat to choose again: this tells them Ann is alive.",
    );
  });

  it('the Zombuul that seemed to die looks dead to everyone: a dead player to choose, not a living one', () => {
    const day = atDay(1, { 1: 'chambermaid', 3: 'professor' });
    const state = apply(day, ...act(day, { kind: 'execute', playerId: 'eve' }).events, {
      type: 'NightStarted',
      night: 2,
    });
    const professor = behaviour('professor', 'choose');
    const chambermaid = behaviour('chambermaid', 'choose');
    expect(
      professor.canChoose!({ ...ctxFor(state, 'cat'), state: asSeenBy(state, 'cat') }, 'eve'),
    ).toBe(true);
    expect(changedTonight(ctxFor(state, 'cat'), professor, ['eve'])).toEqual([]);
    expect(
      chambermaid.canChoose!({ ...ctxFor(state, 'ann'), state: asSeenBy(state, 'ann') }, 'eve'),
    ).toBe(false);
  });
});
