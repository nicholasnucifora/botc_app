import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { runnerFor } from '../../../app/nightRunner';
import { BAD_MOON_RISING as bmr } from '../../../data/scripts';
import type { GameEvent } from '../../../engine/model/events';
import { nightContext } from '../../../engine/night/brief';
import { buildNightPlan, stepBehaviour } from '../../../engine/night/plan';
import { buildGame, until } from '../../../engine/testing/builders';
import { PlayerStage, ChoiceHandBack } from './PlayerStage';
import { choiceOutcome, type StepEnv } from './stepEnv';

function turn(role: string, choices: string[], extras: GameEvent[] = [], charge = false) {
  const demon = role === 'po' || role === 'shabaloth';
  const night = charge ? 3 : 2;
  const state = buildGame(
    [
      ['Maya', role],
      ['Theo', 'gossip'],
      ['Isla', 'tealady'],
      ['Leo', 'gambler'],
      ['Ella', demon ? 'assassin' : charge ? 'po' : 'shabaloth'],
      ['Jade', 'goon'],
      ['Owen', 'professor'],
    ],
    [
      ...until({ kind: 'night', night: 2 }),
      ...(charge
        ? ([
            { type: 'NightStepCompleted', night: 2, stepId: role, result: { kind: 'declined' } },
            { type: 'DawnReached', night: 2 },
            { type: 'NightStarted', night: 3 },
          ] as const)
        : []),
      ...extras,
    ],
    bmr.id,
  );
  const step = buildNightPlan(state, bmr, night).find((s) => s.id === role)!;
  const env: StepEnv = {
    state,
    step,
    night,
    ctx: nightContext(state, night, state.players.maya!, () => 'reminder'),
    behaviour: stepBehaviour(step, night),
    runner: { ...runnerFor(null, state.id, night, step.id), choices },
    set: vi.fn(),
    complete: vi.fn(),
  };
  const render = (component: typeof PlayerStage) =>
    renderToStaticMarkup(createElement(component, { env }));
  return { pick: render(PlayerStage), back: render(ChoiceHandBack), outcome: choiceOutcome(env) };
}

it.each([
  ['shabaloth', ['isla', 'theo']],
  ['po', ['isla', 'theo', 'leo']],
] as const)(
  'shows the same numbered %s choices to a Lunatic and keeps every effect private',
  (role, ids) => {
    const run = (actor: string) => turn(actor, [...ids], [], role === 'po');
    const real = run(role);
    const pretend = run('lunatic');
    expect(real.pick).toMatch(/in (attack )?order/);
    expect(real.pick).toContain('Isla, pick 1');
    expect(real.pick).toContain('Theo, pick 2');
    expect(real.pick).toContain('Confirm order');
    expect(real.pick).toMatch(/>1<.*Isla.*>2<.*Theo/);
    expect(turn(role, ['theo'], [], role === 'po').pick).toMatch(/confirm-order" disabled/);
    expect(real.back).toContain('Attack order');
    expect(real.back).toMatch(/>1<.*Isla.*>2<.*Theo/);
    if (role === 'po') expect(real.back).toMatch(/>3<.*Leo/);
    expect(pretend.pick).toBe(real.pick);
    expect(pretend.back).toBe(real.back);
    expect(pretend.outcome?.effects).toEqual([]);
    expect(real.outcome?.result).toEqual({ kind: 'choice', playerIds: ids });
    expect(
      real.outcome?.effects.filter((e) => e.type === 'PlayerDied').map((e) => e.playerId),
    ).toEqual(ids);
    expect(real.pick + real.back).not.toMatch(
      /gossip|tea lady|gambler|lunatic|died|protected|undo/i,
    );
  },
);

it('keeps a simultaneous choice, a single attack and hidden identities free of attack cues', () => {
  for (const { pick, back } of [
    turn('innkeeper', ['isla', 'theo']),
    turn('po', ['theo']),
    turn(
      'shabaloth',
      ['isla', 'theo'],
      [{ type: 'StorytellerCharacterAdded', characterId: 'tor' }],
    ),
  ])
    expect(pick + back).not.toMatch(/pick-number|attack order|swap order/i);
});

it('uses seat numbers to distinguish namesakes without sorting the picks by seat', () => {
  const { pick, back } = turn(
    'shabaloth',
    ['isla', 'theo'],
    [{ type: 'PlayerRenamed', playerId: 'isla', name: 'Theo' }],
  );
  for (const page of [pick, back]) expect(page).toMatch(/Theo \(seat 3\).*Theo \(seat 2\)/);
});

it('keeps a simulated attack harmless but still lets the Goon affect the Lunatic', () => {
  const { outcome, back } = turn('lunatic', ['isla', 'jade']);
  expect(outcome?.effects).toContainEqual(
    expect.objectContaining({
      type: 'ReminderAdded',
      playerId: 'maya',
      sourceCharacterId: 'goon',
      label: 'Drunk',
    }),
  );
  expect(outcome?.effects.some((e) => e.type === 'PlayerDied')).toBe(false);
  expect(back).not.toMatch(/goon|drunk|lunatic/i);
});

it('uses the actual night confirmation to check victory after the two attacks in either order', () => {
  const deaths = ['ella', 'jade', 'owen'].map(
    (playerId) => ({ type: 'PlayerDied', playerId, cause: 'other' }) as const,
  );
  const a = turn('shabaloth', ['theo', 'isla'], deaths);
  expect(a.pick).not.toMatch(/Ella.*?, dead/);
  expect(a.outcome?.effects.filter((e) => e.type === 'PlayerDied').map((e) => e.playerId)).toEqual([
    'isla',
  ]);
  expect(a.outcome?.win).toBeNull();
  const b = turn('shabaloth', ['isla', 'theo'], deaths);
  expect(b.outcome?.win?.winner).toBe('evil');
});
