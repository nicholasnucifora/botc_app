import { BAD_MOON_RISING_GUIDE } from './badMoonRising';
import { SECTS_AND_VIOLETS_GUIDE } from './sectsAndViolets';
import { TRAVELLERS_GUIDE } from './travellers';
import { TROUBLE_BREWING_GUIDE } from './troubleBrewing';
import type { CharacterGuide } from './types';

export type { CharacterGuide } from './types';

/** What the guide says about each character on the three scripts, and their Travellers. */
export const CHARACTER_GUIDE: Readonly<Record<string, CharacterGuide>> = {
  ...TROUBLE_BREWING_GUIDE,
  ...BAD_MOON_RISING_GUIDE,
  ...SECTS_AND_VIOLETS_GUIDE,
  ...TRAVELLERS_GUIDE,
};

/** The Travellers, who can join any game: the ones that come with the three scripts. */
export const TRAVELLER_IDS: readonly string[] = [
  'scapegoat',
  'gunslinger',
  'beggar',
  'bureaucrat',
  'thief',
  'apprentice',
  'matron',
  'judge',
  'bishop',
  'voudon',
  'barista',
  'harlot',
  'butcher',
  'bonecollector',
  'deviant',
];

export function characterGuide(id: string): CharacterGuide | undefined {
  return CHARACTER_GUIDE[id];
}
