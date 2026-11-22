import { describe, expect, it } from 'vitest';
import { buildGame } from '../engine/testing/builders';
import { needsKeepAwakeTip, phoneKind } from './keepAwake';

describe('which kind of phone', () => {
  it('tells Android from iPhone and iPad', () => {
    expect(phoneKind('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131.0', 5)).toBe('android');
    expect(phoneKind('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Safari', 5)).toBe(
      'apple',
    );
    // An iPad asking for the desktop site says it's a Mac.
    expect(phoneKind('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari', 5)).toBe('apple');
  });

  it('a computer is neither', () => {
    expect(phoneKind('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari', 0)).toBe('other');
    expect(phoneKind('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0', 0)).toBe('other');
  });
});

describe('the tip about keeping the phone awake', () => {
  const ran = (by: string, finished: boolean) =>
    buildGame(
      [['Zoe', 'imp']],
      [
        { type: 'StorytellerSet', rosterId: by, name: by },
        ...(finished ? [{ type: 'GameEnded' as const, winner: 'good' as const, reason: '' }] : []),
      ],
    );

  it('is for a Storyteller who has never finished a game', () => {
    expect(needsKeepAwakeTip([], 'nick', [])).toBe(true);
    // Someone else's game, or one of theirs that isn't over, doesn't count.
    expect(needsKeepAwakeTip([{ state: ran('ed', true) }], 'nick', [])).toBe(true);
    expect(needsKeepAwakeTip([{ state: ran('nick', false) }], 'nick', [])).toBe(true);
  });

  it('stops once they have, or once they say they have it sorted', () => {
    expect(needsKeepAwakeTip([{ state: ran('nick', true) }], 'nick', [])).toBe(false);
    expect(needsKeepAwakeTip([], 'nick', ['nick'])).toBe(false);
  });
});
