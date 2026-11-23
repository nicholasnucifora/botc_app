import { describe, expect, it } from 'vitest';
import { TROUBLE_BREWING } from '../../data/scripts';
import { characterModule } from '../characters/registry';
import type { GameEvent } from '../model/events';
import type { GameState } from '../model/state';
import type { Answers } from '../resolution/decisions';
import { detectWin } from '../resolution/wins';
import { asSeenBy, publiclyAlive } from '../selectors/life';
import { apply, buildGame, until, type SeatSpec } from '../testing/builders';
import type { NightBehaviour } from './behaviour';
import { nightContext, stepNotices } from './brief';
import { buildNightPlan } from './plan';

let ids = 0;
const newId = () => `r${++ids}`;

/** 10 players, clockwise from Zoe. */
const GAME: SeatSpec[] = [
  ['Zoe', 'imp'],
  ['Alex', 'scarletwoman'],
  ['Pat', 'poisoner'],
  ['Mo', 'monk'],
  ['Sol', 'soldier'],
  ['May', 'mayor'],
  ['Rav', 'ravenkeeper'],
  ['Una', 'undertaker'],
  ['Em', 'empath'],
  ['Fay', 'fortuneteller'],
];

/** Night 2 has begun (day 1 passed with nothing happening). */
const night2 = (seats: SeatSpec[] = GAME, before: GameEvent[] = []) =>
  buildGame(seats, [
    { type: 'RedHerringSet', playerId: 'em' },
    ...until({ kind: 'day', day: 1 }),
    ...before,
    { type: 'NightStarted', night: 2 },
  ]);

function choose(id: string) {
  const night = characterModule(id).night;
  if (night?.kind !== 'choose') throw new Error(`${id} doesn't choose`);
  return night as Extract<NightBehaviour, { kind: 'choose' }>;
}

const ctxFor = (state: GameState, playerId: string, night = 2) =>
  nightContext(state, night, state.players[playerId]!, newId);

/** The Imp (or whoever is acting as it) attacks a player. */
const attack = (state: GameState, targetId: string, answers: Answers = {}, impId = 'zoe') =>
  choose('imp').resolve(ctxFor(state, impId), [targetId], answers);

const afterAttack = (state: GameState, targetId: string, answers: Answers = {}) =>
  apply(state, ...attack(state, targetId, answers).events);

const planIds = (state: GameState, night = 2) =>
  buildNightPlan(state, TROUBLE_BREWING, night).map((s) => s.id);

const protect = (targetId: string): GameEvent => ({
  type: 'ReminderAdded',
  reminderId: `safe-${targetId}`,
  playerId: targetId,
  label: 'Safe',
  sourceCharacterId: 'monk',
  sourcePlayerId: 'mo',
  expires: 'dawn',
});

const poison = (playerId: string): GameEvent => ({
  type: 'ReminderAdded',
  reminderId: `p-${playerId}`,
  playerId,
  label: 'Poisoned',
  sourceCharacterId: 'poisoner',
  sourcePlayerId: 'pat',
  expires: 'dusk',
});

describe('other nights plan', () => {
  it('wakes the night* characters in the official order', () => {
    expect(planIds(night2())).toEqual([
      'dusk',
      'poisoner',
      'monk',
      'imp',
      'empath',
      'fortuneteller',
      'dawn',
    ]);
  });

  it("dead players don't wake", () => {
    const state = night2(GAME, [{ type: 'PlayerDied', playerId: 'em', cause: 'other' }]);
    expect(planIds(state)).not.toContain('empath');
  });

  it('the Undertaker wakes only after an execution death ⚠', () => {
    const executed: GameEvent[] = [{ type: 'Executed', playerId: 'sol' }];
    expect(planIds(night2(GAME, executed))).toContain('undertaker');

    const exiled = GAME.concat([['Tom', 'beggar', 'good']]);
    expect(planIds(night2(exiled, [{ type: 'Exiled', playerId: 'tom' }]))).not.toContain(
      'undertaker',
    );

    // Executing someone already dead isn't a death.
    const deadAlready: GameEvent[] = [
      { type: 'PlayerDied', playerId: 'sol', cause: 'other' },
      { type: 'Executed', playerId: 'sol' },
    ];
    expect(planIds(night2(GAME, deadAlready))).not.toContain('undertaker');
  });

  it('the Undertaker is shown the Drunk, not their believed Townsfolk', () => {
    const seats = GAME.map((s): SeatSpec => (s[0] === 'Sol' ? ['Sol', 'drunk', 'soldier'] : s));
    const state = night2(seats, [{ type: 'Executed', playerId: 'sol' }]);
    const undertaker = characterModule('undertaker').night;
    if (undertaker?.kind !== 'character') throw new Error('expected a character step');
    expect(undertaker.answer(ctxFor(state, 'una')).truth).toBe('drunk');
  });
});

describe("the Imp's kill", () => {
  it('kills an ordinary player', () => {
    const state = afterAttack(night2(), 'em');
    expect(state.players.em!.alive).toBe(false);
    expect(state.deaths.at(-1)).toMatchObject({ playerId: 'em', cause: 'demon' });
  });

  it('a Monk-protected player survives ⚠', () => {
    const state = afterAttack(night2(GAME, []), 'em');
    expect(state.players.em!.alive).toBe(false);
    const safe = apply(night2(), protect('em'));
    expect(afterAttack(safe, 'em').players.em!.alive).toBe(true);
  });

  it('the sober Soldier survives; a poisoned Soldier dies ⚠', () => {
    expect(afterAttack(night2(), 'sol').players.sol!.alive).toBe(true);
    const poisoned = apply(night2(), poison('sol'));
    expect(afterAttack(poisoned, 'sol').players.sol!.alive).toBe(false);
  });

  it('a poisoned Imp kills nobody', () => {
    const poisoned = apply(night2(), poison('zoe'));
    expect(attack(poisoned, 'em').events).toEqual([]);
  });

  it('asks who dies when the Mayor is attacked ★, and the Ravenkeeper then wakes', () => {
    const state = night2();
    const pending = attack(state, 'may');
    expect(pending.events).toEqual([]);
    const decision = choose('imp').decisions!(ctxFor(state, 'zoe'), ['may'], {})[0]!;
    expect(decision.id).toBe('mayor');
    // The Soldier can't take the Mayor's death, and nobody is dead yet.
    expect(decision.options.map((o) => o.value)).not.toContain('sol');

    const bounced = afterAttack(state, 'may', { mayor: 'rav' });
    expect(bounced.players.may!.alive).toBe(true);
    expect(bounced.players.rav!.alive).toBe(false);
    const plan = planIds(bounced);
    expect(plan.indexOf('ravenkeeper')).toBeGreaterThan(plan.indexOf('imp'));

    expect(afterAttack(state, 'may', { mayor: 'may' }).players.may!.alive).toBe(false);
  });
});

describe('the starpass ⚠', () => {
  it('the Scarlet Woman must take it with 5 or more alive, and is woken straight after', () => {
    const state = afterAttack(night2(), 'zoe');
    expect(state.players.zoe!.alive).toBe(false);
    expect(state.players.alex!.characterId).toBe('imp');
    const plan = buildNightPlan(state, TROUBLE_BREWING, 2);
    const imp = plan.findIndex((s) => s.id === 'imp');
    expect(plan[imp + 1]).toMatchObject({ kind: 'youare', actorIds: ['alex'], characterId: 'imp' });
    expect(detectWin(state)).toBeNull();
  });

  it('otherwise the Storyteller picks which Minion ★', () => {
    const seats = GAME.map((s): SeatSpec => (s[0] === 'Alex' ? ['Alex', 'baron'] : s));
    const state = night2(seats);
    const decision = choose('imp').decisions!(ctxFor(state, 'zoe'), ['zoe'], {})[0]!;
    expect(decision.id).toBe('starpass');
    expect(decision.options.map((o) => o.value).sort()).toEqual(['alex', 'pat']);
    const after = afterAttack(state, 'zoe', { starpass: 'pat' });
    expect(after.players.pat!.characterId).toBe('imp');
  });

  it('the Poisoner becoming the Imp ends their poison', () => {
    const seats = GAME.map((s): SeatSpec => (s[0] === 'Alex' ? ['Alex', 'baron'] : s));
    const state = apply(night2(seats), poison('em'));
    const after = afterAttack(state, 'zoe', { starpass: 'pat' });
    expect(nightContext(after, 2, after.players.em!, newId).sober).toBe(true);
  });

  it('with no Minion alive, the Demon is dead and good wins', () => {
    const seats = GAME.map((s): SeatSpec => (s[0] === 'Alex' ? ['Alex', 'chef'] : s));
    const state = night2(seats, [{ type: 'PlayerDied', playerId: 'pat', cause: 'other' }]);
    expect(detectWin(afterAttack(state, 'zoe'))).toEqual({
      winner: 'good',
      reason: 'The Demon is dead.',
    });
  });

  it('choosing themself while Monk-protected does nothing ⚠', () => {
    const state = afterAttack(apply(night2(), protect('zoe')), 'zoe');
    expect(state.players.zoe!.alive).toBe(true);
    expect(state.characterChanges).toEqual([]);
  });
});

describe('the Scarlet Woman after a day-time takeover', () => {
  it('is told at her slot, then acts as the Imp', () => {
    const state = night2(GAME, [
      { type: 'Executed', playerId: 'zoe' },
      { type: 'CharacterChanged', playerId: 'alex', characterId: 'imp', cause: 'scarletwoman' },
    ]);
    const plan = buildNightPlan(state, TROUBLE_BREWING, 2);
    const ids = plan.map((s) => s.id);
    expect(ids.indexOf('scarletwoman')).toBeLessThan(ids.indexOf('imp'));
    expect(plan.find((s) => s.id === 'scarletwoman')).toMatchObject({ kind: 'youare' });
    expect(plan.find((s) => s.id === 'imp')?.actorIds).toEqual(['alex']);
  });

  it("doesn't wake otherwise", () => {
    expect(planIds(night2())).not.toContain('scarletwoman');
  });
});

describe('information on later nights', () => {
  it('the Fortune Teller gets a yes for a dead Imp', () => {
    const seats = GAME.map((s): SeatSpec => (s[0] === 'Alex' ? ['Alex', 'baron'] : s));
    const state = afterAttack(night2(seats), 'zoe', { starpass: 'pat' });
    const ft = choose('fortuneteller').resolve(ctxFor(state, 'fay'), ['zoe', 'mo'], {});
    expect(ft.yesNo?.truth).toBe(true);
  });

  it('the Empath skips dead neighbours ⚠', () => {
    // Em (seat 9) sits between Una and Fay. With Fay dead, the next alive is Zoe (the Imp).
    const state = night2(GAME, [{ type: 'PlayerDied', playerId: 'fay', cause: 'other' }]);
    const empath = characterModule('empath').night;
    if (empath?.kind !== 'number') throw new Error('expected a number step');
    expect(empath.answer(ctxFor(state, 'em')).truth).toBe(1);
  });

  it('the dawn brief announces who died', () => {
    const state = afterAttack(night2(), 'em');
    const dawn = buildNightPlan(state, TROUBLE_BREWING, 2).at(-1)!;
    expect(stepNotices(state, dawn, 2, newId)[0]!.text).toBe(
      "Announce: Em died tonight. (Don't say how.)",
    );
  });
});

describe('what the players know at night ⚠', () => {
  it("nobody knows who died tonight until dawn: the Fortune Teller's phone shows the Imp's kill alive", () => {
    let state = afterAttack(night2(), 'em');
    expect(state.players.em!.alive).toBe(false);
    expect(publiclyAlive(state, state.players.em!)).toBe(true);
    expect(asSeenBy(state, 'fay').players.em!.alive).toBe(true);
    state = apply(state, { type: 'DawnReached', night: 2 });
    expect(publiclyAlive(state, state.players.em!)).toBe(false);
  });

  it('the Imp choosing themself stays secret too', () => {
    const state = afterAttack(night2(), 'zoe');
    expect(state.players.zoe!.alive).toBe(false);
    expect(asSeenBy(state, 'fay').players.zoe!.alive).toBe(true);
  });

  it('the Ravenkeeper knows they died; nobody else does yet', () => {
    const state = afterAttack(night2(), 'rav');
    expect(asSeenBy(state, 'rav').players.rav!.alive).toBe(false);
    expect(asSeenBy(state, 'fay').players.rav!.alive).toBe(true);
  });

  it('a death by day is known at once, and still known that night', () => {
    const state = night2(GAME, [{ type: 'Executed', playerId: 'em' }]);
    expect(asSeenBy(state, 'fay').players.em!.alive).toBe(false);
  });
});

describe("the Fortune Teller's brief", () => {
  const ftStep = (state: GameState) =>
    buildNightPlan(state, TROUBLE_BREWING, 2).find((s) => s.characterId === 'fortuneteller')!;

  it("says who'd get a yes on one line, by name and photo (no seat numbers)", () => {
    const state = night2();
    const line = stepNotices(state, ftStep(state), 2, newId).find((n) =>
      n.text.startsWith('Red herring'),
    )!;
    expect(line.text).toBe('Red herring: Em, Demon: Zoe.');
    expect(line.parts).toEqual([
      'Red herring: ',
      { player: 'em' },
      ', Demon: ',
      { player: 'zoe' },
      '.',
    ]);
  });

  it('a Recluse who might register as the Demon shows with their icon', () => {
    const seats = GAME.map((s): SeatSpec => (s[0] === 'Sol' ? ['Rex', 'recluse'] : s));
    const state = night2(seats);
    const recluse = stepNotices(state, ftStep(state), 2, newId).find((n) =>
      n.text.startsWith('Your call'),
    )!;
    expect(recluse.text).toBe('Your call: Rex might register as the Demon.');
    expect(recluse.parts).toContainEqual({ player: 'rex', role: true });
  });
});
