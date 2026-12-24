import { getCharacter } from '../../data/characters';
import type { Script } from '../../data/scripts';
import { bagCounts, legalTeamCounts, sameCounts, MIN_PLAYERS, MAX_PLAYERS } from './counts';
import { evilInfoWith } from '../selectors/storyteller';

export interface BagReview {
  playerCount: number;
  characterIds: readonly string[];
  storytellerCharacters: readonly string[];
  drunkBelieves: string | null;
  bluffs: readonly string[];
}
interface Tip {
  title: string;
  why: string;
  roles: string[];
}
const names = (ids: string[]) => ids.map((id) => getCharacter(id).name).join(' + ');

/** Private suggestions only. Never change a chosen character, reject a bag,
 * or use a bluff / the Drunk's token as evidence of a working ability. */
export function bagAdvice(script: Script, bag: BagReview): Tip[] {
  const { playerCount: n, storytellerCharacters: extras, bluffs, drunkBelieves } = bag;
  const ids = bag.characterIds.filter((id) => script.characterIds.includes(id));
  if (n < MIN_PLAYERS || n > MAX_PLAYERS || ids.length !== n) return [];
  const actual = bagCounts(ids);
  if (!legalTeamCounts(n, ids, extras).some((split) => sameCounts(split, actual))) return [];
  const has = (id: string) => ids.includes(id);
  const present = (...roles: string[]) => roles.filter(has);
  const tips: Tip[] = [];
  const add = (title: string, why: string, roles: string[]) => tips.push({ title, why, roles });
  if (has('librarian') && has('vortox') && !bagCounts(script.characterIds).outsider)
    add(
      'No false Librarian clue',
      'Zero is true here and the sheet has no Outsider token to show instead. Switch out the Librarian or the Vortox, or add an Outsider to the sheet.',
      ['librarian', 'vortox'],
    );
  const converts = ids.filter((id) => id === 'goon' || id === 'fanggu');
  // A lone Goon is also the Fang Gu's only good Outsider to jump to.
  // Changing that same person's team twice cannot add two evil players.
  if (converts.length > 1 && actual.outsider > 1 && !extras.includes('spiritofivory')) {
    add(
      'Evil can grow twice',
      `${names(converts)} can each turn a player evil. Try just one of these, or add Spirit of Ivory under Fabled & Loric to limit evil to one extra player.`,
      converts,
    );
  }
  const small = present('shabaloth', 'fanggu', 'eviltwin', 'goon');
  if (n < 7 && small.length) {
    add(
      'Small group',
      `At ${n} players, ${names(small)} can tip the game quickly. Consider saving ${small.length === 1 ? 'this character' : 'these characters'} for seven or more players.`,
      small,
    );
  }
  const attacks = present('shabaloth', 'po');
  const more = present('assassin', 'gambler', 'gossip', 'grandmother', 'godfather', 'tinker');
  if (n <= 9 && attacks.length && more.length && !(n < 7 && has('shabaloth'))) {
    const roles = [...attacks, ...more];
    add(
      'A short game is possible',
      `${names(roles)} can cost town several lives in one night. If you want another day of discussion, swap out a source of deaths or include some protection.`,
      roles,
    );
  }
  const noise = present('nodashii', 'poisoner', 'pukka', 'drunk', 'sweetheart');
  if (noise.length >= 3 || (n <= 9 && noise.length >= 2 && has('nodashii')))
    add(
      'Several unreliable abilities',
      `${names(noise)} can leave town with few clues to trust. Consider trading one for a character that leaves other abilities working.`,
      noise,
    );
  const clues = [
    'washerwoman',
    'librarian',
    'investigator',
    'chef',
    'empath',
    'fortuneteller',
    'dreamer',
    'clockmaker',
    'seamstress',
    'mathematician',
    'grandmother',
    'chambermaid',
  ];
  const spare = clues.find(
    (id) =>
      script.characterIds.includes(id) && !has(id) && id !== drunkBelieves && !bluffs.includes(id),
  );
  if (has('pukka') && has('sage') && has('ravenkeeper')) {
    const suggestion = spare
      ? `For an earlier clue, try the ${getCharacter(spare).name} in place of one of them.`
      : 'You can still give a true clue if town needs help.';
    add(
      'Two risky death clues',
      `If the Sage or Ravenkeeper dies while poisoned by the Pukka, their final clue may be false. ${suggestion}`,
      ['pukka', 'sage', 'ravenkeeper', ...(spare ? [spare] : [])],
    );
  }
  if (
    !tips.length &&
    spare &&
    !clues.some(has) &&
    !has('philosopher') &&
    !has('artist') &&
    !has('savant') &&
    !has('juggler') &&
    !has('gossip')
  ) {
    add(
      'Few early clues',
      `If you want a clue to get discussion going, try the ${getCharacter(spare).name}. A game built around watching who survives can work too.`,
      [spare],
    );
  }
  if (bluffs.length === 3 && evilInfoWith(n, extras)) {
    if (has('drunk') && drunkBelieves && bluffs.includes(drunkBelieves))
      add(
        'A bluff overlaps the Drunk',
        `The Drunk thinks they’re the ${getCharacter(drunkBelieves).name}. Swap that bluff unless you want two players making the same claim.`,
        ['drunk', drunkBelieves],
      );
    else if (bluffs.every((id) => getCharacter(id).team === 'outsider'))
      add(
        'Only Outsider bluffs',
        'A Townsfolk bluff gives evil a way to share invented clues without making another Outsider claim.',
        [...bluffs],
      );
  }
  return tips;
}
