import { describe, expect, it } from 'vitest';
import { extend, pause, remaining, resume, startStage } from './dayTimer';

const base = { gameId: 'g', dawnSeq: 10 };
const MIN = 60_000;

describe('day timer', () => {
  it('counts down from a timestamp and goes negative when over time', () => {
    const t = startStage(base, 'discussion', 5 * MIN, 0);
    expect(remaining(t, 2 * MIN)).toBe(3 * MIN);
    expect(remaining(t, 6 * MIN)).toBe(-MIN);
  });

  it('pauses and resumes without losing time', () => {
    let t = startStage(base, 'discussion', 5 * MIN, 0);
    t = pause(t, MIN);
    expect(remaining(t, 10 * MIN)).toBe(4 * MIN);
    t = resume(t, 10 * MIN);
    expect(remaining(t, 11 * MIN)).toBe(3 * MIN);
  });

  it('adds time from now if already over, and re-arms the alarm', () => {
    let t = { ...startStage(base, 'discussion', MIN, 0), warned: true, alarmed: true };
    t = extend(t, 2 * MIN, 3 * MIN); // a minute over, then +2 minutes
    expect(remaining(t, 3 * MIN)).toBe(2 * MIN);
    expect(t.alarmed).toBe(false);
    expect(t.warned).toBe(false);
  });

  it('adds time while paused', () => {
    let t = pause(startStage(base, 'nominations', 2 * MIN, 0), 0);
    t = extend(t, MIN, 0);
    expect(remaining(t, 99 * MIN)).toBe(3 * MIN);
  });
});
