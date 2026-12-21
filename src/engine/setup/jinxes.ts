import { getCharacter } from '../../data/characters';
import pairs from '../../data/official/jinxes.json';
import type { Script } from '../../data/scripts';

/** A pair can be stored in either order. Both names matter even for identical rule text. */
export const JINXES = pairs.flatMap(({ id, jinx }) =>
  jinx.map(({ id: other, reason }) => ({
    first: getCharacter(id),
    second: getCharacter(other),
    reason,
  })),
);

export function publicJinxes(...scripts: Script[]) {
  const ids = new Set(scripts.flatMap((script) => script.characterIds));
  return JINXES.filter(({ first, second }) => ids.has(first.id) && ids.has(second.id));
}

/** Old logs and prepared bags may still list the Djinn. It is never a manual choice. */
export function isManualExtra(id: string) {
  return id !== 'djinn';
}

export function manualExtras(ids: readonly string[]) {
  return ids.filter(isManualExtra);
}

export function scriptExtras(script: Script, selected: readonly string[]) {
  const extras = manualExtras(selected);
  if (publicJinxes(script).length) extras.push('djinn');
  return extras;
}

export function characterJinxes(id: string) {
  return id === 'djinn'
    ? JINXES
    : JINXES.filter(({ first, second }) => first.id === id || second.id === id);
}
