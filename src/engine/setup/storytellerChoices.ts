import { getCharacter } from '../../data/characters';
import { canAddFabled } from '../characters/storyteller/deusExFiasco';
import type { GameState } from '../model/state';
import { isManualExtra } from './jinxes';

/** Timing for new choices only. Earlier games can contain mid-game Loric additions. */
export function canAddExtra(state: GameState, id: string) {
  const { team } = getCharacter(id);
  if (team === 'loric' || id === 'revolutionary') return state.phase.kind === 'setup';
  return team === 'fabled' && isManualExtra(id) && canAddFabled(state, id);
}

function group(title: string, choices: [id: string, hint: string][], duringPlay = false) {
  return {
    title,
    duringPlay,
    items: choices.map(([id, hint]) => ({ character: getCharacter(id), hint })),
  };
}

/** Recommendations are separate from permission to add a character. */
const duringPlay = [
  group(
    'Short on time',
    [
      ['fiddler', 'Out of time or stuck? You call the final contest.'],
      ['doomsayer', 'With 4+ alive, players can speed things up by calling for deaths.'],
    ],
    true,
  ),
  group(
    'Keep everyone involved',
    [
      ['hellslibrarian', 'Get the room quiet for a vote or explanation.'],
      ['ferryman', 'Give the dead their spent votes back on the final day.'],
    ],
    true,
  ),
];

const preparation = [
  group('Welcome new players', [
    ['angel', 'Discourage early kills of nervous newcomers.'],
    ['buddhist', 'Give newcomers the first two minutes to speak.'],
    ['revolutionary', 'Before dealing, pair two neighbours who want to help each other.'],
  ]),
  group('Build the bag', [
    ['toymaker', 'Give small games more time. The Demon must skip an attack.'],
    ['sentinel', 'Keep the Outsider count uncertain.'],
    ['spiritofivory', 'Limit how far evil can grow through team changes.'],
    ['gardener', 'Pick who gets each role to suit the group.'],
    ['pope', 'Repeat good characters and offer them as Demon bluffs.'],
  ]),
  group('Give more clues', [
    ['duchess', 'Give three volunteers a clue to compare. One hears a lie.'],
    ['zenomancer', 'Reward personal challenges with reliable clues.'],
  ]),
  group('Add uncertainty', [
    ['fibbin', 'Too easy to solve? You can give one good player a false clue.'],
    ['deusexfiasco', 'Keep players guessing after you correct a mistake.'],
    ['knaves', 'Run with two Storytellers, one of whom lies.'],
    ['tor', 'Let players deduce their own roles and teams.'],
  ]),
  group('Change nominations', [
    ['bigwig', 'Give each nominee a single speaker to defend them.'],
    ['ventriloquist', 'Give nominees a reason to try a new character claim.'],
    ['godofug', 'Trade one-syllable speech for a double vote.'],
  ]),
  group('Try a different game', [
    ['hindu', 'Let the first four players to die return as Travellers.'],
    ['stormcatcher', 'Keep a key good character alive unless executed.'],
    ['bootlegger', 'Add possible characters to the sheet or agree on house rules.'],
  ]),
];

export function storytellerGroups(live: boolean) {
  return live ? [...duringPlay, ...preparation] : [...preparation, ...duringPlay];
}
export type StorytellerGroup = (typeof preparation)[number];
