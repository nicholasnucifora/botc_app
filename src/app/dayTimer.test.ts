import { describe, expect, it } from 'vitest';
import {
  backToDiscussion,
  extend,
  pause,
  remaining,
  resume,
  startStage,
  toNominations,
} from './dayTimer';

const base = { gameId: 'g', dawnSeq: 10 };
const MIN = 60_000;

describe('day timer', () => {
  it('starts nominations, and going back picks the discussion up where it was', () => {
    const talking = startStage(base, 'discussion', 5 * MIN, 0);
    const nominations = toNominations(talking, 3 * MIN, 2 * MIN);
    expect(nominations.stage).toBe('nominations');
    expect(remaining(nominations, 2 * MIN)).toBe(3 * MIN);
    // A minute later, they realise that was too early.
    const back = backToDiscussion(nominations, 9 * MIN, 3 * MIN);
    expect(back.stage).toBe('discussion');
    expect(remaining(back, 3 * MIN)).toBe(3 * MIN);
  });

  it('going back to a discussion that had run out stays run out, with no second alarm', () => {
    const talking = { ...startStage(base, 'discussion', MIN, 0), warned: true, alarmed: true };
    const back = backToDiscussion(toNominations(talking, 3 * MIN, 2 * MIN), 9 * MIN, 5 * MIN);
    expect(remaining(back, 5 * MIN)).toBe(-MIN);
    expect(back.alarmed).toBe(true);
  });

  it('going back to a paused discussion is still paused', () => {
    const talking = pause(startStage(base, 'discussion', 5 * MIN, 0), MIN);
    const back = backToDiscussion(toNominations(talking, 3 * MIN, 2 * MIN), 9 * MIN, 5 * MIN);
    expect(back.pausedRemaining).toBe(4 * MIN);
    expect(remaining(back, 20 * MIN)).toBe(4 * MIN);
  });

  it('with no nominations countdown the timer just finishes, and can still go back', () => {
    const talking = startStage(base, 'discussion', 5 * MIN, 0);
    const over = toNominations(talking, null, MIN);
    expect(over.stage).toBe('over');
    expect(remaining(backToDiscussion(over, 9 * MIN, 2 * MIN), 2 * MIN)).toBe(4 * MIN);
  });

  it('ending or restarting the nominations countdown keeps the way back', () => {
    const nominations = toNominations(startStage(base, 'discussion', 5 * MIN, 0), 3 * MIN, MIN);
    const over = startStage(nominations, 'over', 0, 2 * MIN);
    expect(remaining(backToDiscussion(over, 9 * MIN, 3 * MIN), 3 * MIN)).toBe(4 * MIN);
  });

  it('going back without knowing where it was starts the discussion again', () => {
    const old = startStage(base, 'nominations', 3 * MIN, 0);
    expect(remaining(backToDiscussion(old, 9 * MIN, MIN), MIN)).toBe(9 * MIN);
  });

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
