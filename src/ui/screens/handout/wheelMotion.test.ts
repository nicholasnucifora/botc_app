import { describe, expect, it } from 'vitest';
import { pegAt, planWheel, wheelAt, wheelDuration, type WheelEnding } from './wheelMotion';

const plan = (ending: WheelEnding) => ({ ...planWheel(40, () => 0.5), ending });

describe('the role wheel', () => {
  it.each<WheelEnding>(['clean', 'tipsOver', 'bouncesBack'])(
    'always comes to rest exactly on the drawn character (%s)',
    (ending) => {
      const p = plan(ending);
      expect(wheelAt(p, 0)).toBe(0);
      expect(wheelAt(p, wheelDuration(p))).toBeCloseTo(40, 6);
      expect(wheelAt(p, wheelDuration(p) + 1000)).toBeCloseTo(40, 6);
    },
  );

  it('stalls against the peg before the character, then tips over it', () => {
    const p = plan('tipsOver');
    const stalled = wheelAt(p, p.spinMs + p.strainMs / 2);
    expect(pegAt(stalled)).toBe(39); // still showing the one before
    expect(39.5 - stalled).toBeLessThan(0.1);
  });

  it('nearly goes past the character, then rocks back onto it', () => {
    const p = plan('bouncesBack');
    const stalled = wheelAt(p, p.spinMs + p.strainMs / 2);
    expect(pegAt(stalled)).toBe(40);
    expect(40.5 - stalled).toBeLessThan(0.1);
  });

  it('only ever moves forwards during the spin', () => {
    const p = plan('clean');
    let last = -1;
    for (let ms = 0; ms <= p.spinMs; ms += 16) {
      const at = wheelAt(p, ms);
      expect(at).toBeGreaterThanOrEqual(last);
      last = at;
    }
  });
});
