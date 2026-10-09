import { describe, expect, it } from 'vitest';
import { TROUBLE_BREWING } from '../../data/scripts';
import { characterModule } from '../characters/registry';
import type { GameEvent } from '../model/events';
import type { GameState } from '../model/state';
import { applyEvent } from '../reducer';
import { abilityStatus } from '../selectors/status';
import { buildGame, type SeatSpec } from '../testing/builders';
import type { NightBehaviour } from './behaviour';
import { nightContext } from './brief';
import { buildNightPlan, currentStep } from './plan';

let ids = 0;
const newId = () => `r${++ids}`;

/** 9 seats: 8 players + an evil Traveller. Clockwise from Zoe. */
const GAME: SeatSpec[] = [
  ['Zoe', 'imp'],
  ['Alex', 'poisoner'],
  ['Steve', 'fortuneteller'],
  ['Mia', 'chef'],
  ['Ben', 'recluse'],
  ['Sam', 'drunk', 'washerwoman'],
  ['Priya', 'empath'],
  ['Lee', 'investigator'],
  ['Tom', 'thief', 'evil'],
];

function night1(seats: SeatSpec[] = GAME, extra: GameEvent[] = []): GameState {
  return applyEvent(buildGame(seats, [{ type: 'RedHerringSet', playerId: 'mia' }, ...extra]), {
    type: 'NightStarted',
    night: 1,
  });
}

function behaviourOf<K extends NightBehaviour['kind']>(id: string, kind: K) {
  const night = characterModule(id).night;
  if (night?.kind !== kind) throw new Error(`${id} is not a ${kind} character`);
  return night as Extract<NightBehaviour, { kind: K }>;
}

const ctxFor = (state: GameState, playerId: string) =>
  nightContext(state, 1, state.players[playerId]!, newId);

describe('first night plan', () => {
  it('wakes everyone in the official order, the Drunk as their believed character', () => {
    const plan = buildNightPlan(night1(), TROUBLE_BREWING, 1);
    expect(plan.map((s) => s.id)).toEqual([
      'dusk',
      'thief',
      'minioninfo',
      'demoninfo',
      'travellerinfo',
      'poisoner',
      'washerwoman',
      'investigator',
      'chef',
      'empath',
      'fortuneteller',
      'dawn',
    ]);
    expect(plan.find((s) => s.id === 'washerwoman')?.actorIds).toEqual(['sam']);
    expect(plan.find((s) => s.id === 'minioninfo')?.actorIds).toEqual(['alex']);
  });

  it('has no Minion or Demon info with fewer than 7 players', () => {
    const five: SeatSpec[] = [
      ['Zoe', 'imp'],
      ['Alex', 'poisoner'],
      ['Mia', 'chef'],
      ['Ben', 'washerwoman'],
      ['Priya', 'empath'],
    ];
    const ids = buildNightPlan(night1(five), TROUBLE_BREWING, 1).map((s) => s.id);
    expect(ids).not.toContain('minioninfo');
    expect(ids).not.toContain('demoninfo');
  });

  it('moves on as steps are completed', () => {
    let state = night1();
    const plan = buildNightPlan(state, TROUBLE_BREWING, 1);
    expect(currentStep(state, plan, 1)?.id).toBe('dusk');
    state = applyEvent(state, {
      type: 'NightStepCompleted',
      night: 1,
      stepId: 'dusk',
      result: { kind: 'done' },
    });
    expect(currentStep(state, plan, 1)?.id).toBe('thief');
  });
});

describe('Poisoner', () => {
  it('poisons until dusk, and the poison ends if the Poisoner loses their ability', () => {
    let state = night1();
    const outcome = behaviourOf('poisoner', 'choose').resolve(ctxFor(state, 'alex'), ['priya'], {});
    for (const e of outcome.events) state = applyEvent(state, e);
    expect(abilityStatus(state, 'priya').poisonedBy?.sourcePlayerId).toBe('alex');

    // Still poisoned through the day…
    state = applyEvent(state, { type: 'DawnReached', night: 1 });
    expect(abilityStatus(state, 'priya').poisonedBy).not.toBeNull();
    // …and healthy again at the next dusk.
    state = applyEvent(state, { type: 'NightStarted', night: 2 });
    expect(abilityStatus(state, 'priya').poisonedBy).toBeNull();
  });

  it('poison stops when the Poisoner stops being the Poisoner', () => {
    let state = night1();
    for (const e of behaviourOf('poisoner', 'choose').resolve(ctxFor(state, 'alex'), ['priya'], {})
      .events) {
      state = applyEvent(state, e);
    }
    state = applyEvent(state, { type: 'CharacterAssigned', playerId: 'alex', characterId: 'imp' });
    expect(abilityStatus(state, 'priya').poisonedBy).toBeNull();
  });
});

describe('Chef', () => {
  it('counts neighbouring evil pairs, including round the circle', () => {
    // Tom (evil Traveller, seat 9) sits next to Zoe (Imp, seat 1), who sits next to Alex.
    const answer = behaviourOf('chef', 'number').answer(ctxFor(night1(), 'mia'));
    expect(answer.truth).toBe(2);
  });

  it('offers the extra answers the Recluse and Spy allow', () => {
    // Ben (Recluse, seat 5) sits between Mia and Sam: registering evil adds no pair here.
    const seats = GAME.map((s): SeatSpec =>
      s[0] === 'Steve' ? ['Steve', 'recluse'] : s[0] === 'Ben' ? ['Ben', 'fortuneteller'] : s,
    );
    // Steve (Recluse, seat 3) is next to Alex (Poisoner): registering evil makes a third pair.
    const answer = behaviourOf('chef', 'number').answer(ctxFor(night1(seats), 'mia'));
    expect(answer.truth).toBe(2);
    expect(answer.options).toEqual([
      { value: 3, reason: 'If Steve (seat 3) (Recluse) registers as evil' },
    ]);
  });

  it('never picks for a drunk or poisoned Chef: the truth is a reference, plus false suggestions', () => {
    let state = night1();
    for (const e of behaviourOf('poisoner', 'choose').resolve(ctxFor(state, 'alex'), ['mia'], {})
      .events) {
      state = applyEvent(state, e);
    }
    const answer = behaviourOf('chef', 'number').answer(ctxFor(state, 'mia'));
    expect(answer.truth).toBeNull();
    expect(answer.options).toEqual([]);
    expect(answer.reference).toBe(2);
    expect(answer.avoid ?? []).toEqual([]);
    expect(answer.suggestions?.map((s) => s.value)).toEqual([1, 3]);
  });
});

describe('Empath', () => {
  it('counts the nearest alive neighbours', () => {
    // Priya (seat 7) sits between Sam (Drunk) and Lee (Investigator).
    expect(behaviourOf('empath', 'number').answer(ctxFor(night1(), 'priya')).truth).toBe(0);
  });

  it('skips dead neighbours', () => {
    let state = night1();
    state = {
      ...state,
      players: { ...state.players, lee: { ...state.players.lee!, alive: false } },
    };
    // Lee is dead, so the next alive player clockwise is Tom (evil Traveller).
    expect(behaviourOf('empath', 'number').answer(ctxFor(state, 'priya')).truth).toBe(1);
  });
});

describe('Fortune Teller', () => {
  const ft = () => behaviourOf('fortuneteller', 'choose');

  it('says yes for the Demon', () => {
    expect(ft().resolve(ctxFor(night1(), 'steve'), ['zoe', 'lee'], {}).yesNo?.truth).toBe(true);
  });

  it('says yes for the red herring', () => {
    expect(ft().resolve(ctxFor(night1(), 'steve'), ['mia', 'lee'], {}).yesNo?.truth).toBe(true);
  });

  it('says no otherwise, but offers yes if the Recluse might register as the Demon', () => {
    const answer = ft().resolve(ctxFor(night1(), 'steve'), ['ben', 'lee'], {}).yesNo!;
    expect(answer.truth).toBe(false);
    expect(answer.options).toEqual([
      { value: true, reason: 'If Ben (seat 5) (Recluse) registers as the Demon' },
    ]);
  });

  it('a Minion is not a Demon', () => {
    expect(ft().resolve(ctxFor(night1(), 'steve'), ['alex', 'lee'], {}).yesNo?.truth).toBe(false);
  });
});
