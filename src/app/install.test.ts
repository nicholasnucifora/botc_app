import { describe, expect, it } from 'vitest';
import { shouldOfferInstall } from './install';

describe('putting the app on a phone', () => {
  it('asks a phone in the browser, once', () => {
    expect(shouldOfferInstall('android', false, false)).toBe(true);
    expect(shouldOfferInstall('apple', false, false)).toBe(true);
    // Answered (done or skipped), or already opened as the app: not again.
    expect(shouldOfferInstall('android', false, true)).toBe(false);
    expect(shouldOfferInstall('apple', true, false)).toBe(false);
  });

  it('never asks a computer', () => {
    expect(shouldOfferInstall('other', false, false)).toBe(false);
  });
});
