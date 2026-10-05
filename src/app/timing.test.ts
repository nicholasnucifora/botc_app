import { describe, expect, it } from 'vitest';
import { DEFAULT_TIMER_SETTINGS as S, discussionMs, formatClock, nominationsMs } from './timing';

const min = (ms: number | null) => (ms === null ? null : ms / 60_000);

describe('day timings', () => {
  it('discussion scales with living players, with extra time on day 1', () => {
    expect(min(discussionMs(S, 8, 2))).toBe(6);
    expect(min(discussionMs(S, 8, 1))).toBe(8);
    expect(min(discussionMs(S, 5, 3))).toBe(4.5);
  });

  it('discussion stays between 3 and 12 minutes', () => {
    expect(min(discussionMs(S, 2, 5))).toBe(3);
    expect(min(discussionMs(S, 20, 1))).toBe(12);
  });

  it('nominations scale with living players, between 2 and 6 minutes', () => {
    expect(min(nominationsMs(S, 9))).toBe(4);
    expect(min(nominationsMs(S, 3))).toBe(2);
    expect(min(nominationsMs(S, 20))).toBe(6);
  });

  it('fixed and off settings', () => {
    const fixed = { ...S, discussion: { mode: 'fixed' as const, minutes: 7 } };
    expect(min(discussionMs(fixed, 15, 1))).toBe(7);
    expect(nominationsMs({ ...S, nominations: { mode: 'off', minutes: 3 } }, 8)).toBeNull();
  });

  it('formats the clock, including overtime', () => {
    expect(formatClock(245_000)).toBe('4:05');
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(-12_000)).toBe('+0:12');
  });
});
