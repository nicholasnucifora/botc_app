import { CHARACTERS } from '../../characters';
import { SCRIPT_LISTINGS } from '../../scripts';
import { BAD_MOON_RISING_GUIDE } from './badMoonRising';
import { SECTS_AND_VIOLETS_GUIDE } from './sectsAndViolets';
import { TRAVELLERS_GUIDE } from './travellers';
import { TROUBLE_BREWING_GUIDE } from './troubleBrewing';
import type { CharacterGuide } from './types';

export type { CharacterGuide } from './types';

/** Extra running notes for the three scripts and every Traveller. */
export const CHARACTER_GUIDE: Readonly<Record<string, CharacterGuide>> = {
  ...TROUBLE_BREWING_GUIDE,
  ...BAD_MOON_RISING_GUIDE,
  ...SECTS_AND_VIOLETS_GUIDE,
  ...TRAVELLERS_GUIDE,
};

/** Browse the same roster as search, even when an ability has no extra notes yet. */
const byName = [...CHARACTERS].sort((a, b) => a.name.localeCompare(b.name));
const onScripts = new Set(SCRIPT_LISTINGS.flatMap(({ script }) => script?.characterIds ?? []));

export const GUIDE_GROUPS = [
  { id: 'travellers', title: 'Travellers', team: 'traveller' },
  { id: 'fabled', title: 'Fabled', team: 'fabled' },
  { id: 'loric', title: 'Loric', team: 'loric' },
].map(({ id, title, team }) => ({
  id,
  title,
  characterIds: byName.filter((c) => c.team === team).map((c) => c.id),
}));

const grouped = new Set(GUIDE_GROUPS.flatMap((group) => group.characterIds));
export const OTHER_CHARACTER_IDS = byName
  .filter((c) => !onScripts.has(c.id) && !grouped.has(c.id))
  .map((c) => c.id);

export function characterGuide(id: string): CharacterGuide | undefined {
  return CHARACTER_GUIDE[id];
}
