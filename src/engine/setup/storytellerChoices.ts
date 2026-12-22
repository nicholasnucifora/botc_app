import { getCharacter } from '../../data/characters';
import { duchessDeliveries } from '../characters/storyteller/duchess';
import { hasFiddlerOpponent } from '../characters/storyteller/fiddler';
import { eligibleCallers } from '../day/doomsayer';
import type { GameState } from '../model/state';
import { isManualExtra, manualExtras } from './jinxes';

function group(title: string, choices: [id: string, hint: string][]) {
  return {
    title,
    items: choices.map(([id, hint]) => ({ character: getCharacter(id), hint })),
  };
}

/** Only these Fabled allow a first announcement during play. */
const duringPlay = [
  group('Short on time', [
    ['fiddler', 'Out of time or stuck? You call the final contest.'],
    ['doomsayer', 'With 4+ alive, players can speed things up by calling for deaths.'],
  ]),
  group('Keep everyone involved', [
    ['hellslibrarian', 'Get the room quiet for a vote or explanation.'],
    ['ferryman', 'Give the dead their spent votes back on the final day.'],
  ]),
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

const liveIds = new Set(duringPlay.flatMap((g) => g.items.map((item) => item.character.id)));

/** Apply to new choices only. Earlier games with late additions must still replay. */
export function canAddExtra(state: GameState, id: string) {
  if (state.result || state.fiddler || state.storytellerCharacters.includes(id)) return false;
  if (state.phase.kind === 'setup') {
    const { team } = getCharacter(id);
    return (team === 'loric' || team === 'fabled') && isManualExtra(id);
  }
  if (!liveIds.has(id)) return false;
  if (id === 'doomsayer') return eligibleCallers(state).length > 0;
  if (id === 'ferryman') return !state.ferryman?.returned;
  if (id === 'fiddler') return hasFiddlerOpponent(state);
  return true;
}

export function canEndExtra(state: GameState, id: string) {
  if (state.result || state.fiddler || !state.storytellerCharacters.includes(id)) return false;
  if (id === 'ferryman' && state.ferryman?.returned) return false;
  // Finish any visits already in progress before retiring the Duchess.
  if (id === 'duchess' && state.phase.kind === 'night') {
    const night = state.phase.night;
    const steps = state.completedSteps.filter((s) => s.night === night);
    const result = steps.find((s) => s.stepId === 'duchess')?.result;
    if (
      result?.kind === 'duchess' &&
      duchessDeliveries(result).some(
        (visit) =>
          state.seating.includes(visit.id) && !steps.some((step) => step.stepId === visit.stepId),
      )
    )
      return false;
  }
  return liveIds.has(id) || ['angel', 'buddhist', 'duchess'].includes(id);
}

/** The Storyteller can still look up rules chosen before night one. */
export function setupExtrasInPlay(state: GameState) {
  return manualExtras(state.storytellerCharacters).filter((id) => !liveIds.has(id));
}

export function storytellerGroups(state?: GameState) {
  if (!state || state.phase.kind === 'setup') return [...preparation, ...duringPlay];
  return duringPlay
    .map((g) => ({
      ...g,
      items: g.items.filter(
        ({ character: { id } }) =>
          state.storytellerCharacters.includes(id) || canAddExtra(state, id),
      ),
    }))
    .filter((g) => g.items.length > 0);
}
export type StorytellerGroup = (typeof preparation)[number];
