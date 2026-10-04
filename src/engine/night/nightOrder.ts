import { NIGHT_SHEET } from '../../data/characters';
import type { Script } from '../../data/scripts';

export type NightKind = 'first' | 'other';

/**
 * The full night order to use: the script's own order if it has one (homebrew scripts),
 * otherwise the official master night sheet, which covers every released character.
 */
export function masterNightOrder(kind: NightKind, script?: Script): readonly string[] {
  const custom = kind === 'first' ? script?.firstNight : script?.otherNight;
  return custom ?? (kind === 'first' ? NIGHT_SHEET.firstNight : NIGHT_SHEET.otherNight);
}

/**
 * Puts tonight's steps in order. `waking` holds the character ids (and special steps such as
 * "dusk" or "minioninfo") that act tonight. Anything not in `order` doesn't wake at all on
 * that kind of night, so it's dropped.
 */
export function orderNightSteps(waking: Iterable<string>, order: readonly string[]): string[] {
  const wanted = new Set(waking);
  return order.filter((id) => wanted.has(id));
}
