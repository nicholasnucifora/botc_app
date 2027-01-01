import { it, expect, vi, afterEach } from 'vitest';
import { swallowReleaseClick } from './releaseClick';

afterEach(() => {
  vi.unstubAllGlobals();
});

it('catches a hold release in the player frame without swallowing the next toolbar click', () => {
  const studio = Object.assign(new EventTarget(), { setTimeout, clearTimeout });
  vi.stubGlobal('window', studio);
  const frame = new EventTarget();
  const click = (target: EventTarget) =>
    target.dispatchEvent(new Event('click', { cancelable: true }));
  swallowReleaseClick({ target: frame });
  frame.dispatchEvent(new Event('pointerup'));
  expect(click(studio)).toBe(true);
  expect(click(frame)).toBe(false);
  expect(click(frame)).toBe(true);
  swallowReleaseClick();
  studio.dispatchEvent(new Event('pointerup'));
  expect(click(studio)).toBe(false);
  expect(click(studio)).toBe(true);
});
