import type { GameState } from '../engine/model/state';

/** Which kind of phone this is, for advice that differs between them. */
export type PhoneKind = 'android' | 'apple' | 'other';

export function phoneKind(userAgent: string, touchPoints: number): PhoneKind {
  if (/android/i.test(userAgent)) return 'android';
  // An iPad asking for the desktop site says it's a Mac, but has a touchscreen.
  if (/iphone|ipad|ipod/i.test(userAgent) || (/macintosh/i.test(userAgent) && touchPoints > 1)) {
    return 'apple';
  }
  return 'other';
}

/** This phone's kind. */
export function thisPhone(): PhoneKind {
  return phoneKind(navigator.userAgent, navigator.maxTouchPoints || 0);
}

/**
 * Whether to tip a Storyteller off about keeping their phone awake before a game: only before
 * their first finished game, and only until they've said they've done it.
 */
export function needsKeepAwakeTip(
  games: ReadonlyArray<{ state: GameState | null }>,
  storytellerId: string,
  done: readonly string[],
): boolean {
  if (done.includes(storytellerId)) return false;
  return !games.some(
    (g) =>
      g.state?.result &&
      (g.state.storyteller?.rosterId === storytellerId ||
        g.state.knaves?.second.rosterId === storytellerId),
  );
}

/** Caffeine: an Android app that keeps the screen on. */
export const CAFFEINE_URL =
  'https://play.google.com/store/apps/details?id=moe.zhs.caffeine&hl=en_AU';

/** StayOn: a free iPhone app that keeps the screen on (Picture in Picture), from Control Center. */
export const STAYON_URL = 'https://apps.apple.com/app/stayon-keep-screen-awake/id6760693630';
