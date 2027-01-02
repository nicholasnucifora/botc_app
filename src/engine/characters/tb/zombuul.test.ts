import { describe, it, expect } from 'vitest';
import { TROUBLE_BREWING as tb } from '../../../data/scripts';
import { proposeDayAction } from '../../day/actions';
import { whatHappens } from '../../day/outcome';
import { noteText } from '../../day/note';
import { gameEventSchema, type GameEvent } from '../../model/events';
import type { GameState } from '../../model/state';
import { buildNightPlan } from '../../night/plan';
import { resolveDemonKill } from '../../resolution/demonKill';
import { killPlayer, teaLadyFor } from '../../resolution/kill';
import { detectWin } from '../../resolution/wins';
import { dawnChanges, livingCounts } from '../../selectors/life';
import { apply, buildGame, until, type SeatSpec } from '../../testing/builders';
import {
  choose,
  dawn,
  die,
  done,
  extra,
  mark,
  newId,
  next,
  nightOf,
  notes,
  number,
} from '../../testing/snv';

const night2 = { type: 'NightStarted', night: 2 } as const;
function day(reverse = false, ...events: GameEvent[]) {
  const seats: SeatSpec[] = [
    ['Ann', 'zombuul'],
    ['Ben', 'scarletwoman'],
    ['Cat', 'slayer'],
    ['Dan', 'monk'],
    ['Eve', 'undertaker'],
    ['Fin', 'chef'],
    ['Gus', 'harlot', 'good'],
  ];
  return buildGame(reverse ? seats.reverse() : seats, [
    extra('bootlegger'),
    { type: 'BootleggerSet', choices: { characterIds: ['zombuul'], rules: [] } },
    ...until({ kind: 'day', day: 1 }),
    { type: 'NominationsOpened' },
    ...events,
  ]);
}
const execute = (s: GameState, playerId = 'ann') =>
  proposeDayAction(s, { kind: 'execute', playerId }, {}, newId);
const shot = (s: GameState, targetId = 'ann') =>
  proposeDayAction(s, { kind: 'slayer', slayerId: 'cat', targetId }, {}, newId);
const plan = (s: GameState) => buildNightPlan(s, tb, nightOf(s));
const attacks = (s: GameState) =>
  plan(s).filter(
    (step) =>
      step.kind === 'character' &&
      step.characterId === 'zombuul' &&
      !s.completedSteps.some((x) => x.night === nightOf(s) && x.stepId === step.id),
  );
const again = (s: GameState, day: number) =>
  apply(dawn(apply(s, { type: 'NightStarted', night: day })), { type: 'NominationsOpened' });

describe('Scarlet Woman and the Zombuul on a mixed sheet', () => {
  it('counts the apparent execution with exactly five, preserving both lives and a single private briefing after reload', () => {
    const s = day(false, die('fin'));
    const p = execute(s);
    expect(p.decisions).toEqual([]);
    expect(p.events.map((e) => e.type)).toEqual([
      'Executed',
      'PlayerSeemedToDie',
      'CharacterChanged',
    ]);
    expect(noteText(whatHappens(s, s.players.ann!, 'execution'), s)).toContain('Ben');
    const after = day(
      false,
      die('fin'),
      ...p.events.map((e) => gameEventSchema.parse(JSON.parse(JSON.stringify(e)))),
    );
    expect(after.players.ann).toMatchObject({ alive: true, registersDead: true });
    expect(after.players.ben).toMatchObject({
      alive: true,
      characterId: 'zombuul',
      registersDead: false,
    });
    expect(livingCounts(after, 'win').nonTravellers).toBe(5);
    expect(livingCounts(after, 'ability').nonTravellers).toBe(4);
    expect(after.executions).toMatchObject([{ playerId: 'ann', died: false, seeming: true }]);
    const night = apply(after, night2);
    expect(
      plan(night)
        .filter((x) => x.kind === 'youare')
        .map((x) => x.actorIds),
    ).toEqual([['ben']]);
    expect(plan(night).some((x) => x.id === 'undertaker')).toBe(true);
    expect(attacks(night)).toEqual([]);
  });
  it('does not count a living Traveller as the fifth', () => {
    const s = day(false, die('eve'), die('fin'));
    const after = apply(s, ...execute(s).events);
    expect(after.players.ben!.characterId).toBe('scarletwoman');
    expect(after.players.ann!.registersDead).toBe(true);
    expect(detectWin(after)).toBeNull();
  });
  it('does not spend either ability on a protected execution or a Monk-blocked attack', () => {
    const s = day(false, mark('ann', 'Survives Execution', 'devilsadvocate'));
    const protectedNight = apply(
      s,
      ...execute(s).events,
      night2,
      mark('ann', 'Safe', 'monk', 'dan'),
    );
    expect(protectedNight.deaths).toHaveLength(0);
    const blocked = resolveDemonKill(protectedNight, 'ann', 'ann', {}, newId);
    expect(blocked.events).toEqual([]);
    expect(protectedNight.players.ben!.characterId).toBe('scarletwoman');
    expect(attacks(protectedNight)).toHaveLength(1);
  });
  it('does not try again if the Scarlet Woman was poisoned for the first death', () => {
    const s = day(false, mark('ben', 'Poisoned', 'poisoner'));
    const later = again(apply(s, ...execute(s).events), 2);
    expect(later.players.ben!.characterId).toBe('scarletwoman');
    expect(execute(later).win?.winner).toBe('good');
    expect(noteText(whatHappens(later, later.players.ann!, 'execution'), later)).not.toMatch(
      /poisoned/,
    );
  });
  it('still replaces a poisoned Zombuul that dies outright from a Slayer shot', () => {
    const s = day(false, mark('ann', 'Poisoned', 'poisoner'));
    expect(notes(s, 'zombuul').join(' ')).toMatch(/poisoned.*die for real/);
    const after = apply(s, ...shot(s).events);
    expect(after.players.ann!.alive).toBe(false);
    expect(after.players.ben!.characterId).toBe('zombuul');
    expect(detectWin(after)).toBeNull();
  });
  it('counts a poisoned hidden Demon as the fifth at death without a public revival', () => {
    const s = day(false, die('fin'), mark('ben', 'Poisoned', 'poisoner'));
    const later = again(apply(s, ...execute(s).events), 2);
    const poisoned = apply(later, mark('ann', 'Poisoned', 'poisoner'));
    expect(livingCounts(poisoned, 'vote').nonTravellers).toBe(4);
    expect(livingCounts(poisoned, 'ability').nonTravellers).toBe(5);
    const hit = execute(poisoned);
    expect(hit.win).toBeNull();
    const night = apply(poisoned, ...hit.events, { type: 'NightStarted', night: 3 });
    expect(night.players.ben!.characterId).toBe('zombuul');
    expect(plan(night).some((x) => x.id === 'undertaker')).toBe(true);
    expect(attacks(night)).toHaveLength(0);
    expect(dawnChanges(night, 3).died).toEqual([]);
  });
  it('checks both Demons independently for private information, neighbours and protection', () => {
    for (const role of ['empath', 'tealady']) {
      const s = buildGame(
        [
          ['Ann', 'zombuul'],
          ['Ben', 'scarletwoman'],
          ['Cat', 'chef'],
          ['Dan', 'oracle'],
          ['Eve', 'monk'],
          ['Fin', role],
        ],
        [...until({ kind: 'day', day: 1 }), { type: 'NominationsOpened' }],
      );
      const both = again(apply(s, ...execute(s).events), 2);
      const hidden = apply(both, ...execute(both, 'ben').events, {
        type: 'NightStarted',
        night: 3,
      });
      const drunk = apply(hidden, mark('ann', 'Drunk', 'courtier'));
      expect(number(hidden, 'oracle', 'dan').truth).toBe(2);
      expect(number(drunk, 'oracle', 'dan').truth).toBe(1);
      if (role === 'empath') {
        expect(number(hidden, 'empath', 'fin').truth).toBe(0);
        expect(number(drunk, 'empath', 'fin').truth).toBe(1);
      } else {
        expect(teaLadyFor(hidden, 'cat')?.id).toBe('fin');
        expect(teaLadyFor(drunk, 'cat')).toBeNull();
      }
    }
  });
  it('keeps Tor private and does not consume a Hindu reincarnation on a seeming death', () => {
    const s = day(false, extra('tor'), extra('hindu'));
    const after = apply(s, ...shot(s).events, night2);
    expect(after.players.ben!.characterId).toBe('zombuul');
    expect(after.deaths[0]!.hindu).toBeUndefined();
    expect(plan(after).some((x) => x.kind === 'youare')).toBe(false);
  });
  for (const reverse of [false, true]) {
    it(
      'gives each Zombuul a distinct attack after a quiet day, reversed seating = ' + reverse,
      () => {
        const s = day(reverse);
        const night = next(apply(s, ...shot(s).events, night2));
        const turns = attacks(night);
        expect(turns.map((x) => x.actorIds[0]).sort()).toEqual(['ann', 'ben']);
        let state = night;
        for (const [i, turn] of turns.entries()) {
          const target = i ? 'dan' : 'fin';
          const actor = turn.actorIds[0]!;
          const hit = resolveDemonKill(state, actor, target, {}, newId);
          state = done(apply(state, ...hit.events), turn.id, {
            kind: 'choice',
            playerIds: [target],
          });
          expect(state.completedSteps.at(-1)?.action?.actor.id).toBe(actor);
          expect(attacks(state)).toHaveLength(1 - i);
        }
        expect(dawnChanges(state, 3).died.sort()).toEqual(['dan', 'fin']);
      },
    );
    it(
      'requires both real deaths for the ordinary good win, original dies last = ' + reverse,
      () => {
        const s = day(reverse);
        const second = again(apply(s, ...execute(s).events), 2);
        const bothHidden = apply(second, ...execute(second, 'ben').events);
        expect(bothHidden.players.ben!.registersDead).toBe(true);
        const third = again(bothHidden, 3);
        const [first, last] = reverse ? (['ben', 'ann'] as const) : (['ann', 'ben'] as const);
        const lost = execute(third, first);
        expect(lost.win).toBeNull();
        const night = apply(third, ...lost.events, { type: 'NightStarted', night: 4 });
        expect(plan(night).some((x) => x.id === 'undertaker')).toBe(false);
        expect(attacks(night).map((x) => x.actorIds)).toEqual([[last]]);
        expect(execute(apply(dawn(night), { type: 'NominationsOpened' }), last).win?.winner).toBe(
          'good',
        );
      },
    );
  }
  it('does not trigger Mastermind until the last living Zombuul really dies by execution', () => {
    const s = day(false, {
      type: 'CharacterChanged',
      playerId: 'fin',
      characterId: 'mastermind',
      cause: 'pithag',
    });
    const first = apply(s, ...execute(s).events);
    const day2 = again(first, 2);
    const lost = apply(day2, ...execute(day2).events);
    expect(lost.mastermind).toBeFalsy();
    const day3 = again(lost, 3);
    const hidden = apply(day3, ...execute(day3, 'ben').events);
    expect(hidden.mastermind).toBeFalsy();
    const day4 = again(hidden, 4);
    expect(execute(day4, 'ben').events.some((e) => e.type === 'MastermindTriggered')).toBe(true);
  });
  it('keeps both attacks when the Harlot caused the apparent death before the Demon turn', () => {
    const early = choose(apply(day(), night2), 'harlot', ['ann'], null, {
      agree: 'yes',
      die: 'yes',
    });
    expect(plan(early).findIndex((x) => x.kind === 'youare')).toBe(
      plan(early).findIndex((x) => x.id === 'harlot') + 1,
    );
    expect(attacks(early).map((x) => x.actorIds)).toEqual([['ann'], ['ben']]);
    const first = choose(early, 'zombuul', ['fin']);
    expect(attacks(first).map((x) => x.actorIds)).toEqual([['ben']]);
    expect(dawnChanges(first, 2).died).toEqual(['ann', 'gus', 'fin']);
  });
  it('still briefs the Scarlet Woman after a late Assassin hit without adding an attack', () => {
    const s = apply(day(), night2);
    const earlier = done(s, 'zombuul', { kind: 'choice', playerIds: ['fin'] });
    const hit = killPlayer(earlier, 'ann', 'assassin', {}, newId);
    const late = done(apply(earlier, ...hit.events), 'assassin', {
      kind: 'choice',
      playerIds: ['ann'],
    });
    expect(plan(late).findIndex((x) => x.kind === 'youare')).toBe(
      plan(late).findIndex((x) => x.id === 'assassin') + 1,
    );
    expect(late.players.ann!.alive).toBe(false);
    expect(late.players.ben!.characterId).toBe('zombuul');
    expect(detectWin(late)).toBeNull();
    expect(dawnChanges(late, 2).died).toEqual(['ann']);
    expect(attacks(late)).toHaveLength(0);
    expect(attacks(next(late)).map((x) => x.actorIds)).toEqual([['ben']]);
  });
  it('announces only one death at dawn and never repeats a used attack slot after self-targeting', () => {
    const s = apply(day(), night2);
    const attack = resolveDemonKill(s, 'ann', 'ann', {}, newId);
    const after = done(apply(s, ...attack.events), 'zombuul', {
      kind: 'choice',
      playerIds: ['ann'],
    });
    expect(after.players.ben!.characterId).toBe('zombuul');
    expect(dawnChanges(after, 2).died).toEqual(['ann']);
    expect(
      plan(after)
        .filter((x) => x.kind === 'youare')
        .map((x) => x.actorIds),
    ).toEqual([['ben']]);
    expect(attacks(after)).toEqual([]);
    expect(attacks(next(after))).toHaveLength(2);
  });
});
