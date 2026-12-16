import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { runnerFor, type RunnerStage } from '../../../app/nightRunner';
import { TROUBLE_BREWING } from '../../../data/scripts';
import { buildNightPlan } from '../../../engine/night/plan';
import { apply, buildGame, until } from '../../../engine/testing/builders';
import { NightRunner } from './NightRunner';
import { completeShownStep } from './stepEnv';

const start = buildGame(
  [
    ['Eve', 'imp'],
    ['Dan', 'poisoner'],
    ['Anna', 'chef'],
    ['Ben', 'empath'],
    ['Cara', 'monk'],
    ['Bernie', 'butcher', 'evil'],
    ['Maggie', 'bishop', 'evil'],
    ['Fred', 'judge', 'evil'],
    ['Grace', 'beggar', 'good'],
  ],
  until({ kind: 'night', night: 1 }),
);
const state = apply(start, {
  type: 'NightStepCompleted',
  night: 1,
  stepId: 'dusk',
  result: { kind: 'done' },
});
const step = buildNightPlan(state, TROUBLE_BREWING, 1).find((s) => s.kind === 'travellerinfo')!;
const runner = runnerFor(null, state.id, 1, step.id);

vi.mock('../../useGame', () => ({ useGame: () => ({ state, script: TROUBLE_BREWING }) }));
vi.mock('../../../app/nightRunner', async (original) => ({
  ...(await original<typeof import('../../../app/nightRunner')>()),
  useRunnerStore: (select: (store: { runner: typeof runner }) => unknown) => select({ runner }),
}));

function render(stage: RunnerStage) {
  runner.stage = stage;
  return renderToStaticMarkup(createElement(NightRunner, { gameId: state.id, night: 1 }));
}

describe('evil Travellers learn the Demon privately', () => {
  it.each(['player', 'handback'] as const)(
    'shows only the Demon in %s, including a restored handoff',
    (stage) => {
      const html = render(stage);
      expect(html).toContain('This is the Demon');
      expect(html).toContain('Eve');
      expect(html).not.toMatch(
        /Bernie|Maggie|Fred|Grace|Dan|phone-holder|Grimoire|Undo|Travellers/,
      );
    },
  );

  it('shows all recipients only to the Storyteller for the final check', () => {
    const html = render('result');
    for (const name of ['Bernie', 'Maggie', 'Fred']) expect(html).toContain(name);
    expect(html).not.toContain('Grace');
    expect(html).toContain('Show again');
    expect(html).toContain('Yes, continue');
  });

  it('returns to the check after every showing and only records completion on confirmation', () => {
    const complete = vi.fn();
    const set = vi.fn();
    const env = {
      state,
      night: 1,
      step,
      runner,
      behaviour: undefined,
      ctx: undefined,
      complete,
      set,
    };
    for (const stage of ['player', 'handback', 'player'] as const) {
      runner.stage = stage;
      completeShownStep(env);
      expect(set).toHaveBeenLastCalledWith({ stage: 'result' });
      expect(complete).not.toHaveBeenCalled();
    }
    runner.stage = 'result';
    completeShownStep(env);
    expect(complete).toHaveBeenCalledExactlyOnceWith({ kind: 'done' });
    runner.stage = 'player';
    completeShownStep({ ...env, step: { ...step, actorIds: ['bernie'] } });
    expect(complete).toHaveBeenCalledTimes(2);
  });
});
