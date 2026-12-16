import { note, who } from '../../day/note';
import { appearsAlive } from '../../selectors/players';
import { aliveNeighbours } from '../../selectors/seating';
import { abilityUsed, hasAbility } from '../../selectors/status';
import type { GameState } from '../../model/state';
import type { CharacterModule } from '../types';

export function gangsterNeighbours(state: GameState, id: string) {
  if (
    state.players[id]?.characterId !== 'gangster' ||
    !hasAbility(state, id) ||
    abilityUsed(state, id, 'gangster')
  )
    return;
  const { counterclockwise: left, clockwise: right } = aliveNeighbours(state.seating, id, (p) =>
    appearsAlive(state.players[p]!),
  );
  if (left && right && left !== right)
    return { left: state.players[left]!, right: state.players[right]! };
}
export const gangster: CharacterModule = {
  id: 'gangster',
  dayNotices({ state, player, impaired }) {
    const pair = gangsterNeighbours(state, player.id);
    if (!pair) return [];
    return [
      {
        tone: impaired ? 'warning' : 'info',
        parts: note`${who(player)} can ask ${who(pair.left)} or ${who(pair.right)} to agree to the other’s death. ${impaired ? note`${impaired}, so nobody dies.` : 'You must hear the agreement.'}`,
        act: { kind: 'gangster', actorId: player.id, playerId: player.id, label: 'Gangster deal' },
      },
    ];
  },
};
