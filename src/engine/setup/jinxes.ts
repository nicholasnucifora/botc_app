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

export function publicJinxes(script: Script) {
  const ids = new Set(script.characterIds);
  return JINXES.filter(({ first, second }) => ids.has(first.id) && ids.has(second.id));
}

export function characterJinxes(id: string) {
  return id === 'djinn'
    ? JINXES
    : JINXES.filter(({ first, second }) => first.id === id || second.id === id);
}
