import type { CharacterDef } from '../../schema';
import { SCRIPT_LISTINGS } from '../../scripts';
import { characterJinxes } from '../../../engine/setup/jinxes';
import { normalise } from '../search';

/** Official titles use the printed name, including punctuation and capitalisation. */
export function characterWiki(character: CharacterDef) {
  const title = encodeURIComponent(character.name.replaceAll(' ', '_')).replaceAll("'", '%27');
  return 'https://wiki.bloodontheclocktower.com/' + title;
}

export function guideEdition(character: CharacterDef) {
  const scripts = SCRIPT_LISTINGS.filter((s) => s.script?.characterIds.includes(character.id));
  if (scripts.length) return scripts.map((s) => s.name).join(' · ');
  if (['fabled', 'loric', 'traveller'].includes(character.team)) return 'Any script';
  return 'Experimental';
}

export function matchingJinxes(id: string, query: string) {
  const words = normalise(query)
    .split(/[^a-z0-9]+/)
    .filter((word) => word && word !== 'and' && word !== 'with');
  return characterJinxes(id).filter(({ first, second }) => {
    const names = normalise([first.name, second.name, first.id, second.id].join(' '));
    return words.every((w) => names.includes(w));
  });
}
