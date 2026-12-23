import type { GameState } from '../../model/state';
import type { GameEvent } from '../../model/events';
import type { Decision } from '../../resolution/decisions';
import { redHerringPlayers } from '../../setup/preparedBags';

/** First real Fortune Teller ability of the game, including a mid-night gain. */
export function redHerringQuestion(
  state: GameState,
  role: string | null | undefined,
  id = 'redherring',
): Decision[] {
  if (role !== 'fortuneteller' || state.redHerringId) return [];
  const good = redHerringPlayers(state);
  if (!good.length) return [];
  return [
    {
      id,
      question: 'Who is their red herring? Choose a good player, even the Fortune Teller.',
      pick: 'player',
      options: good.map((value) => ({ value, label: state.players[value]!.name })),
    },
  ];
}

export function redHerringEvents(
  state: GameState,
  role: string,
  playerId: string | undefined,
): GameEvent[] {
  return role === 'fortuneteller' &&
    !state.redHerringId &&
    playerId &&
    redHerringPlayers(state).includes(playerId)
    ? [{ type: 'RedHerringSet', playerId }]
    : [];
}
