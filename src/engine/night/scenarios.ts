import { getCharacter } from '../../data/characters';
import type { GameState, PlayerState } from '../model/state';
import type { PlayerId } from '../model/types';
import { possibleAlignments } from '../selectors/registration';
import type { Answer } from './behaviour';

/** One way the players could register: who counts as evil, and which registrations differ. */
interface Scenario {
  evil: ReadonlySet<PlayerId>;
  /** e.g. ["Alex (Spy) registers as good"]. Empty for the true alignments. */
  notes: string[];
}

/**
 * Every combination of how the given players might register as good or evil. The first
 * scenario is always everyone's true alignment. Only the Spy and Recluse (while their ability
 * works) add combinations, so this stays tiny.
 */
export function alignmentScenarios(
  state: GameState,
  players: readonly PlayerState[],
  label: (id: PlayerId) => string,
): Scenario[] {
  let scenarios: Scenario[] = [{ evil: new Set(), notes: [] }];
  for (const player of players) {
    const options = possibleAlignments(state, player);
    const next: Scenario[] = [];
    for (const s of scenarios) {
      options.forEach((alignment, i) => {
        const evil = new Set(s.evil);
        if (alignment === 'evil') evil.add(player.id);
        const note =
          i === 0
            ? []
            : [
                `${label(player.id)} (${getCharacter(player.characterId!).name}) registers as ${alignment}`,
              ];
        next.push({ evil, notes: [...s.notes, ...note] });
      });
    }
    scenarios = next;
  }
  return scenarios;
}

/**
 * Turns a count over every registration scenario into an Answer: the true value plus any
 * other values the rules allow, each with the registration that produces it.
 */
export function countAnswer(
  scenarios: readonly Scenario[],
  count: (evil: ReadonlySet<PlayerId>) => number,
): Answer<number> {
  const [truthScenario, ...rest] = scenarios;
  const truth = truthScenario ? count(truthScenario.evil) : 0;
  const options = new Map<number, string>();
  for (const s of rest) {
    const value = count(s.evil);
    if (value !== truth && !options.has(value)) options.set(value, `If ${s.notes.join(' and ')}`);
  }
  return { truth, options: [...options].map(([value, reason]) => ({ value, reason })) };
}
