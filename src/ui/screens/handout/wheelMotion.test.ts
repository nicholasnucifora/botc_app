import { describe, expect, it } from 'vitest';
import {
  WHEEL,
  flapForce,
  planWheel,
  simulateWheel,
  slotAt,
  wheelAt,
  wheelDuration,
} from './wheelMotion';

/** A repeatable stand-in for Math.random. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

describe('the role wheel', () => {
  it('always comes to rest on the drawn character, by physics alone', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const run = planWheel(40, seeded(seed));
      const rest = run.positions[run.positions.length - 1]!;
      expect(slotAt(rest)).toBe(40);
      // ...and then settles into the middle of the slot.
      expect(wheelAt(run, wheelDuration(run))).toBeCloseTo(40, 6);
    }
  });

  it('never stops on top of a peg: the flap pushes it off', () => {
    for (let speed = 5; speed < 40; speed += 0.37) {
      const positions = simulateWheel(speed);
      const rest = positions[positions.length - 1]!;
      expect(Math.abs(flapForce(rest))).toBeLessThanOrEqual(WHEEL.friction);
    }
  });

  it('sometimes nearly makes the next peg and gets pushed back', () => {
    const runs = Array.from({ length: 12 }, (_, i) => planWheel(40, seeded(100 + i)));
    const rockedBack = runs.filter(
      (r) => Math.max(...r.positions) > r.positions[r.positions.length - 1]! + 0.05,
    );
    expect(rockedBack.length).toBeGreaterThan(0);
  });

  it('starts fast and takes a few seconds', () => {
    const run = planWheel(40, seeded(7));
    expect(wheelDuration(run)).toBeGreaterThan(3000);
    expect(wheelDuration(run)).toBeLessThan(8000);
    expect(wheelAt(run, 500)).toBeGreaterThan(8);
  });
});
