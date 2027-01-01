import { createElement } from 'react';
import { renderToStaticMarkup as render } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { runnerFor } from '../../../app/nightRunner';
import { SECTS_AND_VIOLETS } from '../../../data/scripts';
import { nightContext, stepNotices } from '../../../engine/night/brief';
import { buildNightPlan, stepBehaviour } from '../../../engine/night/plan';
import { buildGame, until } from '../../../engine/testing/builders';
import { useRedesign } from '../../redesign';
import { PlayerStage } from './PlayerStage';
import { PhoneHolders } from './phoneHolders';
import type { StepEnv } from './stepEnv';

vi.mock('../../redesign', () => ({ useRedesign: vi.fn(), toggleRedesign: vi.fn() }));

function meeting(tor = false) {
  const state = buildGame(
    [
      ['Josh', 'eviltwin'],
      ['Zac', 'sage'],
      ['Nina', 'vortox'],
      ['Ed', 'oracle'],
      ['Gia', 'artist'],
    ],
    [
      ...(tor ? [{ type: 'StorytellerCharacterAdded', characterId: 'tor' } as const] : []),
      { type: 'TwinChosen', ownerId: 'josh', playerId: 'zac' },
      ...until({ kind: 'night', night: 1 }),
    ],
    'sects-and-violets',
  );
  const step = buildNightPlan(state, SECTS_AND_VIOLETS, 1).find((s) =>
    tor ? !!s.otherTwin && s.actorIds[0] === 'josh' : s.id === 'eviltwin',
  )!;
  const env: StepEnv = {
    state,
    step,
    night: 1,
    ctx: nightContext(state, 1, state.players.josh!, () => '', step),
    behaviour: stepBehaviour(step, 1),
    runner: { ...runnerFor(null, state.id, 1, step.id), stage: 'player' },
    set: vi.fn(),
    complete: vi.fn(),
  };
  return env;
}

function show(env: StepEnv, modern = true) {
  vi.mocked(useRedesign).mockReturnValue(modern);
  const value = env.step.actorIds.map((id) => env.state.players[id]!);
  return render(
    createElement(PhoneHolders.Provider, { value }, createElement(PlayerStage, { env })),
  );
}

it('introduces only the pair before exposing either token, then shows the two characters once', () => {
  const env = meeting();
  const first = show(env);
  expect(first).toContain('Look at each other');
  expect(first).toContain('Show characters');
  expect(first).not.toMatch(/Sage|Evil Twin|characters\/|hold-button/i);
  const second = show({ ...env, runner: { ...env.runner, view: 'answer' } });
  expect(second).toContain('Sage');
  expect(second).toContain('Evil Twin');
  expect(second).toContain('hold-button');
  expect(second).not.toContain('Show characters');
  for (const page of [first, second]) {
    expect(page.match(/>Josh</g)).toHaveLength(1);
    expect(page.match(/>Zac</g)).toHaveLength(1);
    expect(page).not.toMatch(/Nina|Vortox|Grimoire|New design|Undo/);
  }
  expect(
    stepNotices(env.state, env.step, 1, () => '').some((n) => n.text.includes('eye contact')),
  ).toBe(true);
});

it('keeps the Tor visit private and the original Classic reveal available', () => {
  const tor = show(meeting(true));
  expect(tor).toContain('Sage');
  expect(tor).not.toMatch(/Evil Twin|eviltwin|Look at each other|Show characters/);
  const classic = show(meeting(), false);
  expect(classic).toContain('Sage');
  expect(classic).toContain('Evil Twin');
  expect(classic).not.toContain('Show characters');
});
