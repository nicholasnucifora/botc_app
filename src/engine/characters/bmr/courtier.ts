import { getCharacter } from '../../../data/characters';
import type { GameState } from '../../model/state';
import type { Answers, Decision } from '../../resolution/decisions';
import { playerLabel, seatedPlayers } from '../../selectors/players';

// The player names the character. Resolve a duplicate privately before checking the Goon.
export function courtierTarget(state: GameState, role: string, answers: Answers) {
  const holders = seatedPlayers(state).filter((p) => p.characterId === role);
  if (holders.length < 2) return { holder: holders[0], decision: null };
  const decision: Decision = {
    id: 'courtierHolder',
    pick: 'player',
    question: `Which ${getCharacter(role).name} is affected? Choose one privately.`,
    options: holders.map((p) => ({ value: p.id, label: playerLabel(state, p.id) })),
  };
  return { holder: holders.find((p) => p.id === answers.courtierHolder), decision };
}
