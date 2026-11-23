import { getCharacter } from '../characters';

/** Characters that learn things: what good works from, and what a Poisoner wants to spoil. */
const INFO_CHARACTERS: Readonly<Record<string, readonly string[]>> = {
  'trouble-brewing': [
    'washerwoman',
    'librarian',
    'investigator',
    'chef',
    'empath',
    'fortuneteller',
    'undertaker',
    'ravenkeeper',
  ],
  'sects-and-violets': [
    'clockmaker',
    'dreamer',
    'mathematician',
    'flowergirl',
    'towncrier',
    'oracle',
    'savant',
    'seamstress',
    'artist',
    'juggler',
    'sage',
  ],
  // Bad Moon Rising has little info on purpose: good learns by taking risks.
};

/** What lets evil spoil good's info in Trouble Brewing. */
const TB_MISINFORMATION = ['poisoner', 'spy', 'drunk', 'recluse'];

/**
 * Things worth a second look in a finished bag: advice, not rules (the bag is still fine to use).
 * Nothing until the bag is full, so it doesn't nag while it's being made. The Drunk's Townsfolk
 * isn't counted: whatever they learn is up to you.
 */
export function bagHints(
  scriptId: string,
  characterIds: readonly string[],
  playerCount: number,
): string[] {
  if (characterIds.length < playerCount) return [];
  const has = (id: string) => characterIds.includes(id);
  const hints: string[] = [];
  const info = INFO_CHARACTERS[scriptId];
  if (info) {
    const learners = characterIds.filter((id) => info.includes(id)).length;
    if (learners === 0) {
      hints.push('Nobody learns anything: good will have very little to go on.');
    } else if (has('poisoner') && learners < 2) {
      hints.push(
        'The Poisoner has little to poison: add characters that learn things (the Empath, the Fortune Teller…), or pick another Minion.',
      );
    }
  }
  if (
    scriptId === 'trouble-brewing' &&
    !TB_MISINFORMATION.some(has) &&
    characterIds.some((id) => getCharacter(id).team === 'demon')
  ) {
    hints.push(
      'No Poisoner, Spy, Drunk or Recluse: all of good’s info will be true, which makes it hard for evil.',
    );
  }
  return hints;
}
