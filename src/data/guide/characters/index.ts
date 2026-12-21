import { CHARACTERS } from '../../characters';
import { SCRIPT_LISTINGS } from '../../scripts';
import { BAD_MOON_RISING_GUIDE } from './badMoonRising';
import { TOWNSFOLK_GUIDE } from './townsfolk';
import { OUTSIDER_GUIDE } from './outsider';
import { MINION_GUIDE } from './minion';
import { DEMON_GUIDE } from './demon';
import { STORYTELLER_GUIDE } from './storyteller';
import { SECTS_AND_VIOLETS_GUIDE } from './sectsAndViolets';
import { TRAVELLERS_GUIDE } from './travellers';
import { TROUBLE_BREWING_GUIDE } from './troubleBrewing';
import type { CharacterGuide } from './types';

export type { CharacterGuide } from './types';

/** A quick tip and detailed running notes for every official character. */
export const CHARACTER_GUIDE: Readonly<Record<string, CharacterGuide>> = {
  ...TOWNSFOLK_GUIDE,
  ...OUTSIDER_GUIDE,
  ...MINION_GUIDE,
  ...DEMON_GUIDE,
  ...STORYTELLER_GUIDE,
  ...TROUBLE_BREWING_GUIDE,
  ...BAD_MOON_RISING_GUIDE,
  ...SECTS_AND_VIOLETS_GUIDE,
  ...TRAVELLERS_GUIDE,
  deusexfiasco: {
    tip: 'Make a real or deliberate mistake, put it right and tell the group. Nobody needs to know which kind it was.',
    run: [
      'Include Deus ex Fiasco in the bag or setup and announce it before play. You can’t add it after a slip.',
      'One honest mistake is enough. If the game is nearly over and you haven’t made one, choose something small you can fix quickly.',
      'At night you could signal the wrong number to the Empath, then show the right number on the phone. Choose Remind at dawn if you still need to tell everyone.',
      'By day you could miscount a raised hand, then correct the total before anyone acts on it. A wrong ruling that you correct also works.',
    ],
    edge: [
      'You can say “I made a mistake and corrected it.” Explain privately to the person affected. Keep their character and the details out of the announcement.',
      'Giving misleading information because a player is drunk or poisoned, or because the Vortox requires it, is following the rules. That alone doesn’t count.',
      'Hide for this game clears the reminders. If you make another mistake, fix it and tell the group again.',
    ],
  },
  angel: {
    tip: 'Help newcomers get a chance to play. Someone who causes a protected player’s death may face a consequence.',
    run: [
      'Ask each newcomer first. During Night 1 prep, tap everyone who agrees on the circle. Announce their names without revealing characters or teams.',
      'If one dies, consider who drove the decision. It could be the Demon, the nominator or someone who persuaded the group. You can decide later or leave it there.',
      'Keep it light. Try one night without an ability, one day without nominations or a short speech challenge. Write your own idea and pick when to be reminded.',
    ],
    edge: [
      'Saving a note leaves votes and abilities unchanged. Handle the effect yourself and dismiss the note when done. For a speech restriction tell the player what to do and when it ends.',
      'For a missed or redirected attack, take the Demon’s choice as usual. After the phone comes back, you can let it stand, stop the attack or redirect it to a Minion.',
      'At the final dawn, tell everyone protection has ended if anyone protected is still alive. The Angel leaves before anyone can act that day.',
    ],
  },
};

/** Browsing and search use the same roster. */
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
