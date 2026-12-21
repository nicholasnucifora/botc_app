import { describe, expect, it } from 'vitest';
import {
  BAD_MOON_RISING,
  SECTS_AND_VIOLETS,
  TROUBLE_BREWING,
  getScript,
} from '../../../data/scripts';
import { gameEventSchema, type GameEvent, type StepResult } from '../../model/events';
import type { GameState } from '../../model/state';
import { apply, buildGame, until, type SeatSpec } from '../../testing/builders';
import { buildNightPlan, stepBehaviour } from '../../night/plan';
import { evilInfoCard, nightContext, stepNotices } from '../../night/brief';
import { resolveDemonKill } from '../../resolution/demonKill';
import { wokeTonight } from '../bmr/woke';
import { poCharged } from '../bmr/outsiders';
import { noAttack, toymakerPass, toymakerStatus } from './toymaker';

const add: GameEvent = { type: 'StorytellerCharacterAdded', characterId: 'toymaker' };
const game = (demon = 'imp', other = ['scarletwoman', 'soldier', 'monk', 'chef'], night = 2) => {
  const script = [TROUBLE_BREWING, SECTS_AND_VIOLETS, BAD_MOON_RISING].find((s) =>
    s.characterIds.includes(demon),
  )!;
  return buildGame(
    [demon, ...other].map((id, i): SeatSpec => ['P' + i, id]),
    [add, ...until({ kind: 'night', night })],
    script.id,
  );
};
const steps = (state: GameState, night = 2) =>
  buildNightPlan(state, getScript(state.scriptId), night);
const finish = (stepId: string, result: StepResult, night = 2): GameEvent =>
  gameEventSchema.parse({ type: 'NightStepCompleted', stepId, night, result });
const next: GameEvent[] = [
  { type: 'DawnReached', night: 2 },
  { type: 'NightStarted', night: 3 },
];
const die = (playerId: string): GameEvent => ({ type: 'PlayerDied', playerId, cause: 'demon' });
function pass(state: GameState, id: string, night = 2) {
  const step = steps(state, night).find((s) => s.id === id)!;
  const actor = state.players[step.actorIds[0]!]!;
  const turn = noAttack(
    step,
    nightContext(state, night, actor, () => 'id'),
    stepBehaviour(step, night),
    {},
  );
  expect(turn.ready).toBe(true);
  return apply(state, ...turn.effects, finish(step.id, turn.result, night));
}

describe('Toymaker', () => {
  it('keeps five-player introductions separate, including three private Demon bluffs', () => {
    const bluffs = ['mayor', 'slayer', 'empath'];
    const state = apply(game('imp', undefined, 1), { type: 'BluffsSet', characterIds: bluffs });
    const plan = steps(state, 1);
    const minion = plan.find((s) => s.kind === 'minioninfo')!;
    const demon = plan.find((s) => s.kind === 'demoninfo')!;
    expect(minion.actorIds).toEqual(['p1']);
    expect(demon.actorIds).toEqual(['p0']);
    expect(evilInfoCard(state, minion)).toMatchObject({ demon: { id: 'p0' }, bluffs: [] });
    expect(evilInfoCard(state, demon)).toMatchObject({ minions: [{ id: 'p1' }], bluffs });
    expect(
      steps(apply(state, { type: 'StorytellerCharacterAdded', characterId: 'tor' }), 1).some(
        (s) => s.kind === 'demoninfo' || s.kind === 'minioninfo',
      ),
    ).toBe(false);
  });
  it.each([
    'imp',
    'fanggu',
    'vigormortis',
    'nodashii',
    'vortox',
    'shabaloth',
    'po',
    'pukka',
    'zombuul',
  ])('offers a real pass for %s and remembers it after a change of night', (id) => {
    const state = game(id);
    const step = steps(state).find((s) => s.id === id)!;
    expect(step.toymaker?.mayPass).toBe(true);
    const after = pass(state, id);
    expect(wokeTonight(after, 2)).toContain('p0');
    expect(toymakerPass(after)?.night).toBe(2);
    expect(toymakerStatus(apply(after, ...next))).toMatch(/chose no attack on night 2/);
    expect(toymakerPass(state)).toBeUndefined();
    expect(steps(apply(after, ...next), 3).some((s) => s.id === 'toymaker')).toBe(false);
    expect(
      steps(apply(state, { type: 'StorytellerCharacterRemoved', characterId: 'toymaker' })).find(
        (s) => s.id === id,
      )?.toymaker,
    ).toBeUndefined();
  });
  it('a Soldier, Monk, dead target or generic skip never discharges the obligation', () => {
    const state = apply(game(), die('p4'), {
      type: 'ReminderAdded',
      reminderId: 'safe',
      playerId: 'p1',
      label: 'Safe',
      sourceCharacterId: 'monk',
      sourcePlayerId: 'p3',
      expires: 'dawn',
    });
    for (const target of ['p2', 'p1', 'p4']) {
      const kill = resolveDemonKill(state, 'p0', target, {}, () => 'id');
      expect(kill.events).toEqual([]);
      const later = apply(state, finish('imp', { kind: 'choice', playerIds: [target] }), ...next);
      expect(toymakerPass(later)).toBeUndefined();
    }
    expect(toymakerPass(apply(state, finish('imp', { kind: 'done' })))).toBeUndefined();
  });
  it.each([true, false])(
    'carries the pass status (%s) to a Scarlet Woman without changing her private card',
    (used) => {
      const before = game();
      const state = apply(
        used ? pass(before, 'imp') : before,
        { type: 'DawnReached', night: 2 },
        die('p0'),
        { type: 'CharacterChanged', playerId: 'p1', characterId: 'imp', cause: 'scarletwoman' },
        die('p4'),
        { type: 'NightStarted', night: 3 },
      );
      const plan = steps(state, 3);
      const step = plan.find((s) => s.kind === 'character' && s.characterId === 'imp')!;
      expect(step.actorIds).toEqual(['p1']);
      expect(step.toymaker?.forced).toBe(!used);
      const reveal = plan.find((s) => s.kind === 'youare')!;
      expect(reveal.message).toBeUndefined();
      expect(
        stepNotices(state, reveal, 3, () => 'id')
          .map((n) => n.text)
          .join(' '),
      ).toContain(used ? 'night 2' : 'still needs');
    },
  );
  it('forces the pass before a lethal attack, ignores Travellers, and records no wake', () => {
    const state = game('imp', ['chef', 'soldier', 'butcher']);
    expect(steps(state).find((s) => s.id === 'imp')).toMatchObject({
      asleep: true,
      toymaker: { forced: true, mayPass: false },
    });
    const after = pass(state, 'imp');
    expect(wokeTonight(after, 2)).not.toContain('p0');
    expect(toymakerPass(after)?.result.kind).toBe('done');
    expect(steps(apply(after, ...next), 3).find((s) => s.id === 'imp')?.toymaker?.mayPass).toBe(
      true,
    );
  });
  it('checks multiple attacks and protection at the attack step', () => {
    expect(
      steps(game('shabaloth', ['gossip', 'assassin', 'chambermaid'])).find(
        (s) => s.id === 'shabaloth',
      )?.asleep,
    ).toBe(true);
    expect(
      steps(game('shabaloth', ['sailor', 'fool', 'chambermaid'])).find((s) => s.id === 'shabaloth')
        ?.asleep,
    ).toBeFalsy();
    const state = apply(
      game('zombuul', ['grandmother', 'assassin', 'chambermaid'], 1),
      finish('grandmother', { kind: 'players', playerIds: ['p3'] }, 1),
      { type: 'DawnReached', night: 1 },
      { type: 'NightStarted', night: 2 },
    );
    expect(steps(state).find((s) => s.id === 'zombuul')?.asleep).toBe(true);
  });
  it('an Exorcist putting the Demon to sleep is not a Toymaker pass', () => {
    const state = apply(
      game('po', ['exorcist', 'chambermaid']),
      finish('exorcist', { kind: 'choice', playerIds: ['p0'] }),
    );
    const step = steps(state).find((s) => s.id === 'po')!;
    expect(step.asleep).toBe(true);
    expect(step.toymaker).toBeUndefined();
    expect(toymakerPass(pass(state, 'po'))).toBeUndefined();
  });
  it('the real Po charges only on a voluntary choice. A Lunatic never settles the real obligation', () => {
    const state = game('po', ['lunatic', 'sailor', 'assassin', 'gossip']);
    const fake = pass(state, 'lunatic');
    expect(toymakerPass(fake)).toBeUndefined();
    expect(steps(fake).find((s) => s.id === 'lunatic-told')?.message).toMatch(/no-one/);
    const after = apply(pass(fake, 'po'), ...next);
    expect(poCharged(after, 'po', 3)).toBe(true);
    expect(steps(after, 3).find((s) => s.id === 'po')?.toymaker?.mayPass).toBe(false);
    expect(poCharged(pass(game('po', ['gossip', 'assassin']), 'po'), 'po', 3)).toBe(false);
  });
  it('the Pukka can pass on night one and a later pass still resolves previous poison', () => {
    expect(
      steps(game('pukka', undefined, 1), 1).find((s) => s.id === 'pukka')?.toymaker?.mayPass,
    ).toBe(true);
    const state = apply(
      game('pukka', undefined, 1),
      {
        type: 'ReminderAdded',
        reminderId: 'venom',
        playerId: 'p4',
        label: 'Poisoned',
        sourceCharacterId: 'pukka',
        sourcePlayerId: 'p0',
        expires: 'never',
      },
      { type: 'DawnReached', night: 1 },
      { type: 'NightStarted', night: 2 },
    );
    const after = pass(state, 'pukka');
    expect(after.players.p4!.alive).toBe(false);
    expect(after.reminders.some((r) => r.id === 'venom')).toBe(false);
    expect(toymakerPass(after)?.night).toBe(2);
  });
});
