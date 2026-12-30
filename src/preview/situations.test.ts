import { describe, it, expect } from 'vitest';
import { TROUBLE_BREWING } from '../data/scripts';
import { mixedSheets } from '../engine/testing/mixedSheets';
import { bagAdvice } from '../engine/setup/bagAdvice';
import { preparedBagProblem } from '../engine/setup/preparedBags';
import { dayTable, nightReading } from './situations';
import { makeExample, initialBags, contents, readyFor } from './bagExamples';
import { situations, nightStep, type Situations } from './sample';
describe('sample situations', () => {
  it('shows only ready bags for this exact script and table size', () => {
    const saved = initialBags();
    expect(readyFor(saved, TROUBLE_BREWING, 10)).toEqual([{ name: 'Robin', total: 1 }]);
    expect(readyFor(saved, mixedSheets[0]!, 10)).toEqual([{ name: 'Jade', total: 1 }]);
    expect(readyFor(saved, TROUBLE_BREWING, 9)).toEqual([]);
    expect(readyFor(saved, TROUBLE_BREWING, 12)).toEqual([{ name: 'Robin', total: 1 }]);
    for (const b of saved) expect(preparedBagProblem(b.script, contents(b))).toBeNull();
    const reserved = saved.map((b) => ({ ...b, inUse: b.count === 10 }));
    expect(readyFor(reserved, TROUBLE_BREWING, 10)).toEqual([]);
    expect(readyFor(reserved, TROUBLE_BREWING, 12)).toEqual([{ name: 'Robin', total: 1 }]);
  });
  it('uses actual setup validation and recommendations', () => {
    for (const scene of Object.keys(situations.bag) as Situations['bag'][]) {
      const bag = makeExample(scene);
      const problem = preparedBagProblem(bag.script, contents(bag));
      if (scene === 'draft') expect(problem).toBeTruthy();
      else expect(problem, scene).toBeFalsy();
      if (scene === 'tips') expect(bagAdvice(bag.script, contents(bag))).not.toHaveLength(0);
    }
  });
  it('keeps public vote counts, private reminders and timer phases consistent', () => {
    const busy = dayTable('busy', false);
    expect(busy.silence).toBe(120);
    expect(busy.notices.length).toBeGreaterThan(3);
    expect(busy.notices.some((n) => n.icon === 'virgin')).toBe(false);
    expect(dayTable('busy', true).notices.some((n) => n.icon === 'virgin')).toBe(true);
    expect(dayTable('butcher', true).butcher).toBe('Owen');
    expect(dayTable('voudon', true).targets).toBeNull();
    expect(dayTable('tie', true).targets?.needed).toBe(6);
    expect(dayTable('final', true).returning).toHaveLength(3);
  });
  it('matches real false information, registration and Knaves rules', () => {
    const read = (scene: Situations['night'], poison = false) =>
      nightReading(scene, poison, null, false).result;
    expect(nightReading('fortune', false, null, false, ['maya', 'sam']).check?.yesNo?.truth).toBe(
      true,
    );
    expect(read('current').truth).toBe(1);
    expect(read('drunk').truth).toBeNull();
    expect(read('current', true).truth).toBeNull();
    expect(read('spy').options).toHaveLength(2);
    expect(read('vortox', true).avoid).toEqual([1]);
    expect(nightReading('fibbin', false, null, true).result.avoid).toEqual([1]);
    expect(nightReading('fibbin', true, null, true).available).toBe(false);
    expect(nightReading('knaves', false, 'second', false).result.avoid).toEqual([1]);
    expect(nightReading('knaves', false, 'first', false).result.truth).toBe(1);
    expect(nightReading('both', false, 'first', false).result.avoid).toEqual([1]);
    expect(nightStep('empath', false, 'vortox').timeline.some((p) => p.role === 'imp')).toBe(false);
  });
});
