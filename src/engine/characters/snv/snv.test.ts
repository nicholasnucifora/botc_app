import { describe, expect, it } from 'vitest';
import { SECTS_AND_VIOLETS } from '../../../data/scripts';
import { proposeDayAction, type DayAction } from '../../day/actions';
import type { GameEvent } from '../../model/events';
import type { GameState } from '../../model/state';
import type { NightBehaviour } from '../../night/behaviour';
import { nightContext } from '../../night/brief';
import { buildNightPlan, stepBehaviour } from '../../night/plan';
import type { Answers } from '../../resolution/decisions';
import { detectWin, duskWin } from '../../resolution/wins';
import { alignmentOf } from '../../selectors/players';
import { abilityWorks, hasAbility } from '../../selectors/status';
import { expectedTeamCounts } from '../../setup/counts';
import { apply, buildGame, until, type SeatSpec } from '../../testing/builders';
import { characterModule } from '../registry';

let ids = 0;
const newId = () => `r${++ids}`;

/** 10 players, clockwise from Ann. Seat 5 is the Demon (No Dashii unless changed). */
const SEATS: SeatSpec[] = [
  ['Ann', 'clockmaker'],
  ['Ben', 'dreamer'],
  ['Cat', 'snakecharmer'],
  ['Dan', 'witch'],
  ['Eve', 'nodashii'],
  ['Fin', 'sweetheart'],
  ['Gus', 'seamstress'],
  ['Hal', 'cerenovus'],
  ['Ivy', 'oracle'],
  ['Jo', 'philosopher'],
];

/** The standard seats with some characters replaced, by seat number. */
const seats = (changes: Record<number, string> = {}): SeatSpec[] =>
  SEATS.map(([name, character], i) => [name, changes[i + 1] ?? character]);

const game = (changes: Record<number, string> = {}, extra: GameEvent[] = []) =>
  buildGame(seats(changes), extra, 'sects-and-violets');

/** Night `n` has begun (nothing else happened before it). */
const atNight = (n: number, changes: Record<number, string> = {}, before: GameEvent[] = []) =>
  game(changes, [...until({ kind: 'night', night: n }), ...before]);

/** Day `n` has begun. */
const atDay = (n: number, changes: Record<number, string> = {}, before: GameEvent[] = []) =>
  game(changes, [...until({ kind: 'day', day: n }), ...before]);

function behaviour<K extends NightBehaviour['kind']>(id: string, kind: K) {
  const night = characterModule(id).night;
  if (night?.kind !== kind) throw new Error(`${id} isn't ${kind}`);
  return night as Extract<NightBehaviour, { kind: K }>;
}

const ctxFor = (state: GameState, playerId: string) => {
  const night = state.phase.kind === 'night' ? state.phase.night : 1;
  return nightContext(state, night, state.players[playerId]!, newId);
};

/** A player's night choice: what it does (events, decisions, answers). */
function chooses(
  state: GameState,
  characterId: string,
  actorId: string,
  choices: string[],
  answers: Answers = {},
  picked: string | null = null,
) {
  const b = behaviour(characterId, 'choose');
  const ctx = ctxFor(state, actorId);
  return {
    decisions: b.decisions?.(ctx, choices, answers, picked) ?? [],
    outcome: b.resolve(ctx, choices, answers, picked),
  };
}

/** Records a night step as done, with its effects first (like the app does). */
function complete(
  state: GameState,
  stepId: string,
  effects: GameEvent[] = [],
  playerIds: string[] = [],
) {
  const night = state.phase.kind === 'night' ? state.phase.night : 1;
  return apply(state, ...effects, {
    type: 'NightStepCompleted',
    night,
    stepId,
    result: { kind: 'choice', playerIds },
  });
}

const planIds = (state: GameState) => {
  const night = state.phase.kind === 'night' ? state.phase.night : 1;
  return buildNightPlan(state, SECTS_AND_VIOLETS, night).map((s) => s.id);
};

const act = (state: GameState, action: DayAction, answers: Answers = {}) =>
  proposeDayAction(state, action, answers, newId);

describe('setup', () => {
  it('Fang Gu adds an Outsider', () => {
    expect(expectedTeamCounts(7, ['fanggu'])).toEqual({
      townsfolk: 4,
      outsider: 1,
      minion: 1,
      demon: 1,
    });
  });

  it('Vigormortis removes an Outsider, but only if there is one', () => {
    expect(expectedTeamCounts(7, ['vigormortis'])).toEqual(expectedTeamCounts(7, []));
    expect(expectedTeamCounts(9, ['vigormortis'])).toEqual({
      townsfolk: 6,
      outsider: 1,
      minion: 1,
      demon: 1,
    });
  });
});

describe('No Dashii poison', () => {
  it('poisons the nearest Townsfolk each way, skipping Outsiders and Minions', () => {
    const state = game();
    // Eve (seat 5): Dan (Minion) then Cat; Fin (Outsider) then Gus.
    expect(abilityWorks(state, 'cat')).toBe(false);
    expect(abilityWorks(state, 'gus')).toBe(false);
    expect(abilityWorks(state, 'ben')).toBe(true);
    expect(abilityWorks(state, 'fin')).toBe(true);
    expect(abilityWorks(state, 'dan')).toBe(true);
  });

  it('counts dead Townsfolk, and moves at once when a neighbour changes', () => {
    let state = apply(game(), { type: 'PlayerDied', playerId: 'gus', cause: 'other' });
    expect(abilityWorks(state, 'gus')).toBe(false);
    expect(abilityWorks(state, 'ivy')).toBe(true);
    state = apply(state, {
      type: 'CharacterChanged',
      playerId: 'gus',
      characterId: 'mutant',
      cause: 'pithag',
    });
    expect(abilityWorks(state, 'ivy')).toBe(false);
  });

  it('stops while the No Dashii is poisoned', () => {
    const state = game({}, [
      {
        type: 'ReminderAdded',
        reminderId: 'p',
        playerId: 'eve',
        label: 'Poisoned',
        sourceCharacterId: 'snakecharmer',
        sourcePlayerId: null,
        expires: 'never',
      },
    ]);
    expect(abilityWorks(state, 'cat')).toBe(true);
    expect(abilityWorks(state, 'gus')).toBe(true);
  });
});

describe('Snake Charmer', () => {
  it('swaps characters and alignments with the Demon, who is poisoned for good', () => {
    const state = atNight(2, { 5: 'vortox' });
    const { outcome } = chooses(state, 'snakecharmer', 'cat', ['eve']);
    let after = complete(state, 'snakecharmer', outcome.events, ['eve']);
    expect(after.players.cat).toMatchObject({ characterId: 'vortox' });
    expect(after.players.eve).toMatchObject({ characterId: 'snakecharmer' });
    expect(alignmentOf(after.players.cat!)).toBe('evil');
    expect(alignmentOf(after.players.eve!)).toBe('good');
    // Both are told straight after.
    const plan = planIds(after);
    const at = plan.indexOf('snakecharmer');
    expect(plan.slice(at + 1, at + 3).sort()).toEqual(['youare-cat', 'youare-eve']);
    // The poison lasts past dusk.
    after = apply(after, { type: 'DawnReached', night: 2 }, { type: 'NightStarted', night: 3 });
    expect(abilityWorks(after, 'eve')).toBe(false);
    expect(detectWin(after)).toBeNull();
  });

  it('does nothing when poisoned (here by the No Dashii) or choosing a non-Demon', () => {
    const state = atNight(2);
    expect(abilityWorks(state, 'cat')).toBe(false);
    expect(chooses(state, 'snakecharmer', 'cat', ['eve']).outcome.events).toEqual([]);
    const sober = atNight(2, { 5: 'vortox' });
    expect(chooses(sober, 'snakecharmer', 'cat', ['dan']).outcome.events).toEqual([]);
  });
});

describe('Fang Gu', () => {
  it('jumps to the first Outsider it attacks: they become an evil Fang Gu, the old one dies', () => {
    const state = atNight(2, { 5: 'fanggu', 10: 'mutant' });
    const { outcome } = chooses(state, 'fanggu', 'eve', ['fin']);
    let after = apply(state, ...outcome.events);
    expect(after.players.fin).toMatchObject({ characterId: 'fanggu', alive: true });
    expect(alignmentOf(after.players.fin!)).toBe('evil');
    expect(after.players.eve!.alive).toBe(false);
    // The Sweetheart didn't die, so nobody is made drunk; the game goes on.
    expect(chooses(state, 'fanggu', 'eve', ['fin']).decisions).toEqual([]);
    expect(detectWin(after)).toBeNull();

    // Only once: the new Fang Gu's attack on an Outsider just kills.
    after = apply(after, { type: 'DawnReached', night: 2 }, { type: 'NightStarted', night: 3 });
    const second = chooses(after, 'fanggu', 'fin', ['jo']).outcome;
    expect(apply(after, ...second.events).players.jo!.alive).toBe(false);
    expect(apply(after, ...second.events).players.fin!.alive).toBe(true);
  });
});

describe('Vigormortis', () => {
  it('a Minion it kills keeps their ability, and ★ a Townsfolk neighbour is poisoned', () => {
    const state = atNight(2, { 5: 'vigormortis' });
    const ask = chooses(state, 'vigormortis', 'eve', ['dan']);
    // Dan's nearest Townsfolk: Gus one way (past Eve and Fin), Cat the other.
    expect(ask.decisions[0]).toMatchObject({ id: 'vigormortis', pick: 'player' });
    expect(ask.decisions[0]!.options.map((o) => o.value)).toEqual(['gus', 'cat']);
    const { outcome } = chooses(state, 'vigormortis', 'eve', ['dan'], { vigormortis: 'gus' });
    let after = apply(state, ...outcome.events);
    expect(after.players.dan!.alive).toBe(false);
    expect(hasAbility(after, 'dan')).toBe(true);
    expect(abilityWorks(after, 'gus')).toBe(false);
    after = apply(after, { type: 'DawnReached', night: 2 }, { type: 'NightStarted', night: 3 });
    expect(planIds(after)).toContain('witch');

    // When the Vigormortis dies, it all ends.
    after = apply(after, { type: 'PlayerDied', playerId: 'eve', cause: 'other' });
    expect(hasAbility(after, 'dan')).toBe(false);
    expect(abilityWorks(after, 'gus')).toBe(true);
  });
});

describe('Vortox', () => {
  const withDeath = (state: GameState) =>
    apply(state, { type: 'PlayerDied', playerId: 'dan', cause: 'other' });

  it('makes Townsfolk info false: the truth is not allowed', () => {
    const state = withDeath(atNight(2, { 5: 'vortox' }));
    const answer = behaviour('oracle', 'number').answer(ctxFor(state, 'ivy'));
    expect(answer.truth).toBeNull();
    expect(answer.reference).toBe(1);
    expect(answer.avoid).toEqual([1]);
    expect(answer.suggestions?.map((s) => s.value)).toEqual([0]);
  });

  it('the Barista’s sober & healthy player gets true info anyway', () => {
    const state = withDeath(
      atNight(2, { 5: 'vortox' }, [
        {
          type: 'ReminderAdded',
          reminderId: 'b',
          playerId: 'ivy',
          label: 'Sober & Healthy',
          sourceCharacterId: 'barista',
          sourcePlayerId: null,
          expires: 'dusk',
        },
      ]),
    );
    expect(behaviour('oracle', 'number').answer(ctxFor(state, 'ivy')).truth).toBe(1);
  });

  it('the Dreamer is shown neither true token', () => {
    const state = atNight(2, { 5: 'vortox' });
    const pair = chooses(state, 'dreamer', 'ben', ['dan']).outcome.pair!;
    expect(pair.truth).toBeNull();
    expect(pair.avoid).toEqual(['witch']);
  });

  it('evil wins at dusk if nobody was executed (an execution of a dead player counts)', () => {
    const state = atDay(2, { 5: 'vortox' });
    expect(duskWin(state, 2)?.winner).toBe('evil');
    const dead = apply(state, { type: 'PlayerDied', playerId: 'ann', cause: 'other' });
    expect(duskWin(apply(dead, { type: 'Executed', playerId: 'ann' }), 2)).toBeNull();
  });
});

describe('Philosopher', () => {
  it('affects a matching character created later and stops when the Philosopher dies', () => {
    const s = atNight(2, { 8: 'pithag', 5: 'vigormortis' });
    const picked = complete(
      s,
      'philosopher',
      chooses(s, 'philosopher', 'jo', [], {}, 'artist').outcome.events,
    );
    const made = complete(
      picked,
      'pithag',
      chooses(picked, 'pithag', 'hal', ['ann'], {}, 'artist').outcome.events,
    );
    expect(abilityWorks(made, 'ann')).toBe(false);
    expect(
      abilityWorks(apply(made, { type: 'PlayerDied', playerId: 'jo', cause: 'other' }), 'ann'),
    ).toBe(true);
  });
  it('gains an ability in play: the holder is drunk until the Philosopher dies', () => {
    const state = atNight(1, { 5: 'vortox' });
    const { outcome } = chooses(state, 'philosopher', 'jo', [], {}, 'dreamer');
    let after = apply(state, ...outcome.events, {
      type: 'NightStepCompleted',
      night: 1,
      stepId: 'philosopher',
      result: { kind: 'picked', playerIds: [], characterId: 'dreamer' },
    });
    expect(after.players.jo!.gainedAbility).toBe('dreamer');
    expect(abilityWorks(after, 'ben')).toBe(false);
    // Both wake as the Dreamer, at the Dreamer's time.
    const plan = planIds(after);
    expect(plan).toContain('dreamer');
    expect(plan.indexOf('dreamer-philosopher')).toBe(plan.indexOf('dreamer') + 1);
    after = apply(after, { type: 'PlayerDied', playerId: 'jo', cause: 'other' });
    expect(abilityWorks(after, 'ben')).toBe(true);
  });

  it('a drunk or poisoned Philosopher gains nothing (but still wakes as it)', () => {
    const state = atNight(1, { 5: 'vortox' }, [
      {
        type: 'ReminderAdded',
        reminderId: 'p',
        playerId: 'jo',
        label: 'Poisoned',
        sourceCharacterId: 'snakecharmer',
        sourcePlayerId: null,
        expires: 'dusk',
      },
    ]);
    const { outcome } = chooses(state, 'philosopher', 'jo', [], {}, 'dreamer');
    let after = apply(state, ...outcome.events);
    expect(abilityWorks(after, 'ben')).toBe(true);
    after = apply(after, { type: 'DawnReached', night: 1 }, { type: 'NightStarted', night: 2 });
    expect(planIds(after)).toContain('dreamer-philosopher');
    expect(ctxFor(after, 'jo').sober).toBe(false);
  });

  it('nobody wakes for an ability with nothing to do at night', () => {
    for (const id of ['savant', 'artist', 'mutant']) {
      const state = atNight(1, { 5: 'vortox' });
      const { outcome } = chooses(state, 'philosopher', 'jo', [], {}, id);
      const after = apply(state, ...outcome.events);
      expect(after.players.jo!.gainedAbility).toBe(id);
      expect(planIds(after).some((step) => step.startsWith(id))).toBe(false);
    }
  });
});

describe('Juggler', () => {
  it('learns how many guesses were right when made, the next night', () => {
    let state = atDay(1, { 1: 'juggler', 5: 'vortox' });
    state = apply(state, {
      type: 'JugglerGuessed',
      jugglerId: 'ann',
      guesses: [
        { playerId: 'ben', characterId: 'dreamer' },
        { playerId: 'eve', characterId: 'vortox' },
        { playerId: 'cat', characterId: 'witch' },
      ],
    });
    // Later changes don't alter it.
    state = apply(
      state,
      { type: 'NightStarted', night: 2 },
      { type: 'CharacterChanged', playerId: 'ben', characterId: 'mutant', cause: 'pithag' },
    );
    expect(planIds(state)).toContain('juggler');
    // Under the Vortox the true 2 isn't allowed.
    expect(behaviour('juggler', 'number').answer(ctxFor(state, 'ann')).reference).toBe(2);
  });
});

describe('Sage', () => {
  it('wakes when killed by the Demon, not when executed', () => {
    const state = atNight(2, { 5: 'vortox', 7: 'sage' });
    const { outcome } = chooses(state, 'vortox', 'eve', ['gus']);
    expect(planIds(complete(state, 'vortox', outcome.events, ['gus']))).toContain('sage');
    const answer = behaviour('sage', 'players').answer(
      ctxFor(complete(state, 'vortox', outcome.events, ['gus']), 'gus'),
    );
    expect(answer.avoid).toEqual(['eve']);

    const executed = atDay(1, { 5: 'vortox', 7: 'sage' }, [{ type: 'Executed', playerId: 'gus' }]);
    expect(planIds(apply(executed, { type: 'NightStarted', night: 2 }))).not.toContain('sage');
  });
});

describe('Barber', () => {
  it('moves Philosopher drunkenness to the new holder and gives a swapped Clockmaker starting information', () => {
    const s = atNight(1, { 5: 'vigormortis', 6: 'barber' });
    const day = apply(
      s,
      ...chooses(s, 'philosopher', 'jo', [], {}, 'dreamer').outcome.events,
      { type: 'DawnReached', night: 1 },
      { type: 'Executed', playerId: 'fin' },
      { type: 'NightStarted', night: 2 },
    );
    const swapped = complete(
      day,
      'barber',
      chooses(day, 'barber', 'eve', ['ann', 'ben']).outcome.events,
      ['ann', 'ben'],
    );
    expect(abilityWorks(swapped, 'ben')).toBe(true);
    expect(abilityWorks(swapped, 'ann')).toBe(false);
    expect(planIds(swapped)).toContain('clockmaker');
    expect(planIds(swapped).indexOf('clockmaker')).toBeGreaterThan(
      planIds(swapped).indexOf('youare-ben'),
    );
  });
  it('if the Barber died today, the Demon may swap 2 players: alignments stay', () => {
    const state = apply(
      atDay(1, { 5: 'vortox', 6: 'barber' }),
      { type: 'Executed', playerId: 'fin' },
      {
        type: 'NightStarted',
        night: 2,
      },
    );
    const step = buildNightPlan(state, SECTS_AND_VIOLETS, 2).find((s) => s.id === 'barber');
    expect(step?.actorIds).toEqual(['eve']);
    const { outcome } = chooses(state, 'barber', 'eve', ['ann', 'dan']);
    const after = apply(state, ...outcome.events);
    expect(after.players.ann!.characterId).toBe('witch');
    expect(alignmentOf(after.players.ann!)).toBe('good');
    expect(after.players.dan!.characterId).toBe('clockmaker');
    expect(alignmentOf(after.players.dan!)).toBe('evil');
  });
});

describe('Witch', () => {
  it('loses her ability when only 3 players live', () => {
    const deaths: GameEvent[] = ['ann', 'ben', 'cat', 'fin', 'gus', 'hal', 'ivy'].map(
      (playerId) => ({ type: 'PlayerDied', playerId, cause: 'other' }),
    );
    expect(planIds(atNight(2, { 5: 'vortox' }))).toContain('witch');
    expect(planIds(atNight(2, { 5: 'vortox' }, deaths))).not.toContain('witch');
  });

  it('the cursed player dies when they nominate', () => {
    const state = atDay(1, { 5: 'vortox' }, [
      {
        type: 'ReminderAdded',
        reminderId: 'c',
        playerId: 'ann',
        label: 'Cursed',
        sourceCharacterId: 'witch',
        sourcePlayerId: 'dan',
        expires: 'dusk',
      },
    ]);
    const proposal = act(state, { kind: 'witch', playerId: 'ann' });
    expect(proposal.events).toContainEqual({ type: 'PlayerDied', playerId: 'ann', cause: 'witch' });
  });
});

describe('Cerenovus', () => {
  it('the mad player is told straight after the Cerenovus', () => {
    const state = atNight(2, { 5: 'vortox' });
    const { outcome } = chooses(state, 'cerenovus', 'hal', ['ann'], {}, 'mutant');
    const after = apply(state, ...outcome.events, {
      type: 'NightStepCompleted',
      night: 2,
      stepId: 'cerenovus',
      result: { kind: 'picked', playerIds: ['ann'], characterId: 'mutant' },
    });
    const plan = buildNightPlan(after, SECTS_AND_VIOLETS, 2);
    const at = plan.findIndex((s) => s.id === 'cerenovus');
    expect(plan[at + 1]).toMatchObject({
      kind: 'told',
      actorIds: ['ann'],
      shownCharacterId: 'mutant',
    });
  });
});

describe('Pit-Hag', () => {
  it('introduces a new Clockmaker before giving their starting number, once', () => {
    const s = atNight(2, { 1: 'savant', 8: 'pithag' });
    const changed = complete(
      s,
      'pithag',
      chooses(s, 'pithag', 'hal', ['ben'], {}, 'clockmaker').outcome.events,
    );
    const steps = planIds(changed);
    expect(steps).toContain('clockmaker');
    expect(steps.indexOf('clockmaker')).toBeGreaterThan(steps.indexOf('youare-ben'));
    const later = apply(
      changed,
      { type: 'DawnReached', night: 2 },
      { type: 'NightStarted', night: 3 },
    );
    expect(planIds(later)).not.toContain('clockmaker');
  });
  it('keeps the Storyteller’s choice when a Pit-Hag death triggers the Sweetheart', () => {
    const s = atNight(2, { 5: 'vortox', 8: 'pithag' });
    const change = (answers: Answers) =>
      chooses(s, 'pithag', 'hal', ['ann'], { death1: 'fin', ...answers }, 'fanggu');
    expect(change({}).decisions.map((d) => d.id)).toEqual(['death1', 'death1:sweetheart']);
    const made = apply(s, ...change({ 'death1:sweetheart': 'ben', death2: 'none' }).outcome.events);
    expect(made.players.fin?.alive).toBe(false);
    expect(abilityWorks(made, 'ben')).toBe(false);
  });

  it('a newly made good Evil Twin needs an evil partner and a private meeting', () => {
    const s = atNight(2, { 8: 'pithag' });
    const choose = chooses(s, 'pithag', 'hal', ['ben'], {}, 'eviltwin');
    expect(choose.decisions[0]?.options.map((o) => o.value).sort()).toEqual(['dan', 'eve', 'hal']);
    const changed = complete(
      s,
      'pithag',
      chooses(s, 'pithag', 'hal', ['ben'], { twin: 'dan' }, 'eviltwin').outcome.events,
    );
    expect(changed.twinPairs).toEqual([{ ownerId: 'ben', partnerId: 'dan' }]);
    const steps = buildNightPlan(changed, SECTS_AND_VIOLETS, 2);
    expect(steps.find((step) => step.id === 'eviltwin')?.actorIds).toEqual(['ben', 'dan']);
    expect(planIds(changed).indexOf('eviltwin')).toBeGreaterThan(
      planIds(changed).indexOf('youare-ben'),
    );
  });
  it('does nothing if the character is in play; otherwise alignment stays', () => {
    const state = atNight(2, { 5: 'vortox', 8: 'pithag' });
    expect(chooses(state, 'pithag', 'hal', ['ann'], {}, 'vortox').outcome.events).toEqual([]);
    const after = apply(
      state,
      ...chooses(state, 'pithag', 'hal', ['ann'], {}, 'mutant').outcome.events,
    );
    expect(after.players.ann!.characterId).toBe('mutant');
    expect(alignmentOf(after.players.ann!)).toBe('good');
  });

  it('keeps offering Pit-Hag deaths until the Storyteller stops, even in a large game', () => {
    const s = atNight(2, { 5: 'vortox', 8: 'pithag' });
    const decisions = chooses(
      s,
      'pithag',
      'hal',
      ['ann'],
      { death1: 'cat', death2: 'ben', death3: 'jo', death4: 'ivy', death5: 'gus' },
      'fanggu',
    ).decisions;
    expect(decisions.at(-1)?.id).toBe('death6');
    expect(decisions.at(-1)?.options.map((o) => o.value)).toEqual([
      'ann',
      'dan',
      'eve',
      'fin',
      'hal',
      'none',
    ]);
  });
  it('★ making a Demon makes deaths arbitrary', () => {
    const state = atNight(2, { 5: 'vortox', 8: 'pithag' });
    const ask = chooses(state, 'pithag', 'hal', ['ann'], {}, 'nodashii');
    expect(ask.decisions.map((d) => d.id)).toEqual(['death1']);
    const { outcome } = chooses(
      state,
      'pithag',
      'hal',
      ['ann'],
      { death1: 'ben', death2: 'none' },
      'nodashii',
    );
    const after = apply(state, ...outcome.events);
    expect(after.players.ann!.characterId).toBe('nodashii');
    expect(alignmentOf(after.players.ann!)).toBe('good');
    expect(after.players.ben!.alive).toBe(false);
  });

  it('turning the only Demon into something else: good wins', () => {
    const state = atNight(2, { 5: 'vortox', 8: 'pithag' });
    const { outcome } = chooses(state, 'pithag', 'hal', ['eve'], {}, 'mutant');
    expect(detectWin(apply(state, ...outcome.events))?.winner).toBe('good');
  });
});

describe('Evil Twin', () => {
  const twins = (extra: GameEvent[] = []) =>
    atDay(1, { 5: 'vortox', 8: 'eviltwin' }, [{ type: 'TwinChosen', playerId: 'ann' }, ...extra]);

  it("good can't win while both Twins live", () => {
    const state = apply(twins(), { type: 'PlayerDied', playerId: 'eve', cause: 'other' });
    expect(detectWin(state)).toBeNull();
    // Once the twin dies, good wins.
    expect(
      detectWin(apply(state, { type: 'PlayerDied', playerId: 'ann', cause: 'other' }))?.winner,
    ).toBe('good');
  });

  it('evil wins if the good Twin is executed', () => {
    expect(act(twins(), { kind: 'execute', playerId: 'ann' }).win?.winner).toBe('evil');
    expect(act(twins(), { kind: 'execute', playerId: 'hal' }).win).toBeNull();
  });

  it('a poisoned Evil Twin has no ability', () => {
    const state = twins([
      {
        type: 'ReminderAdded',
        reminderId: 'p',
        playerId: 'hal',
        label: 'Poisoned',
        sourceCharacterId: 'snakecharmer',
        sourcePlayerId: null,
        expires: 'never',
      },
    ]);
    expect(act(state, { kind: 'execute', playerId: 'ann' }).win).toBeNull();
    expect(
      detectWin(apply(state, { type: 'PlayerDied', playerId: 'eve', cause: 'other' }))?.winner,
    ).toBe('good');
  });

  it('re-pairs the Twins privately when the Snake Charmer takes the Demon’s team', () => {
    const start = atNight(2, { 5: 'vortox', 8: 'eviltwin' }, [
      { type: 'TwinChosen', playerId: 'cat' },
    ]);
    const swap = chooses(start, 'snakecharmer', 'cat', ['eve']).outcome;
    const changed = complete(start, 'snakecharmer', swap.events);
    expect(alignmentOf(changed.players.cat!)).toBe('evil');
    const replace = buildNightPlan(changed, SECTS_AND_VIOLETS, 2).find(
      (s) => s.characterId === 'eviltwin',
    );
    expect(replace).toBeDefined();
    const ask = stepBehaviour(replace!, 2);
    if (ask?.kind !== 'decide') throw new Error('The Storyteller must choose');
    const ctx = ctxFor(changed, 'hal');
    expect(ask.decisions(ctx, {})[0]?.options.map((o) => o.value)).not.toContain('cat');
    const pair = complete(changed, replace!.id, ask.resolve(ctx, { twin: 'ben' }).events, ['ben']);
    expect(pair.twinPairs).toEqual([{ ownerId: 'hal', partnerId: 'ben' }]);
    expect(
      buildNightPlan(pair, SECTS_AND_VIOLETS, 2).find(
        (s) => s.characterId === 'eviltwin' && s.actorIds.length === 2,
      )?.actorIds,
    ).toEqual(['hal', 'ben']);
    const next = apply(pair, { type: 'DawnReached', night: 2 });
    expect(act(next, { kind: 'execute', playerId: 'ben' }).win?.winner).toBe('evil');
  });

  it('wakes both Twins on the first night', () => {
    const state = atNight(1, { 5: 'vortox', 8: 'eviltwin' }, [
      { type: 'TwinChosen', playerId: 'ann' },
    ]);
    const step = buildNightPlan(state, SECTS_AND_VIOLETS, 1).find((s) => s.id === 'eviltwin');
    expect(step?.actorIds).toEqual(['hal', 'ann']);
  });
});

describe('Klutz', () => {
  const dead = (extra: GameEvent[] = []) =>
    atDay(1, { 5: 'vortox', 6: 'klutz' }, [
      { type: 'PlayerDied', playerId: 'fin', cause: 'other' },
      ...extra,
    ]);

  it('choosing an evil player loses the game for good; a good one, nothing', () => {
    expect(act(dead(), { kind: 'klutz', klutzId: 'fin', chosenId: 'dan' }).win?.winner).toBe(
      'evil',
    );
    expect(act(dead(), { kind: 'klutz', klutzId: 'fin', chosenId: 'ann' }).win).toBeNull();
  });

  it('an evil Klutz choosing an evil player loses for evil', () => {
    const state = dead([
      {
        type: 'CharacterChanged',
        playerId: 'fin',
        characterId: 'klutz',
        cause: 'pithag',
        alignment: 'evil',
      },
    ]);
    expect(act(state, { kind: 'klutz', klutzId: 'fin', chosenId: 'dan' }).win?.winner).toBe('good');
  });

  it('a drunk Klutz has no ability', () => {
    const state = dead([
      {
        type: 'ReminderAdded',
        reminderId: 'd',
        playerId: 'fin',
        label: 'Drunk',
        sourceCharacterId: 'sweetheart',
        sourcePlayerId: null,
        expires: 'never',
      },
    ]);
    expect(act(state, { kind: 'klutz', klutzId: 'fin', chosenId: 'dan' }).win).toBeNull();
  });
});

describe('Sweetheart', () => {
  it('★ when they die, the Storyteller picks someone to be drunk from now on', () => {
    const state = atDay(1, { 5: 'vortox' });
    const ask = act(state, { kind: 'execute', playerId: 'fin' });
    expect(ask.decisions.map((d) => d.id)).toEqual(['sweetheart']);
    const done = act(state, { kind: 'execute', playerId: 'fin' }, { sweetheart: 'ann' });
    const after = apply(state, ...done.events, { type: 'NightStarted', night: 2 });
    expect(abilityWorks(after, 'ann')).toBe(false);
  });
});

describe('info characters', () => {
  it('Clockmaker: steps from the Demon to its nearest Minion', () => {
    const state = atNight(1, { 5: 'vortox', 3: 'mutant' });
    // Eve (seat 5) is 1 step from Dan (seat 4).
    expect(behaviour('clockmaker', 'number').answer(ctxFor(state, 'ann')).reference).toBe(1);
  });

  it('Flowergirl: whether a Demon voted, as marked during the day', () => {
    const state = apply(
      atDay(1, { 5: 'fanggu', 1: 'flowergirl' }),
      { type: 'DayFlagSet', flag: 'demonVoted', value: true },
      { type: 'NightStarted', night: 2 },
    );
    expect(behaviour('flowergirl', 'yesno').answer(ctxFor(state, 'ann')).truth).toBe(true);
  });

  it('Seamstress: uses current alignment (after a Snake Charmer swap)', () => {
    let state = atNight(2, { 5: 'fanggu' });
    state = apply(state, ...chooses(state, 'snakecharmer', 'cat', ['eve']).outcome.events);
    const yesNo = chooses(state, 'seamstress', 'gus', ['cat', 'dan']).outcome.yesNo!;
    expect(yesNo.truth).toBe(true);
  });

  it('Dreamer: one of the tokens must be the true character', () => {
    const state = atNight(2, { 5: 'fanggu' });
    expect(chooses(state, 'dreamer', 'ben', ['dan']).outcome.pair?.truth).toBe('witch');
  });
});
