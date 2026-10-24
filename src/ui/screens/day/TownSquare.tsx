import { useSettings } from '../../../app/settings';
import type { GameState } from '../../../engine/model/state';
import type { PlayerId } from '../../../engine/model/types';
import { appearsAlive, seatedPlayers } from '../../../engine/selectors/players';
import { SeatCircle } from '../../components/SeatCircle';

/**
 * The circle as everyone at the table sees it: names, and who is dead. No characters,
 * reminders or bluffs, so the phone can lie on the table as a timer.
 */
export function TownSquare({
  state,
  onPlayerTap,
}: {
  state: GameState;
  onPlayerTap: (playerId: PlayerId) => void;
}) {
  const storytellerName = useSettings((s) => s.storytellerName);
  const players = seatedPlayers(state);
  return (
    <SeatCircle
      storytellerSlot={state.storytellerSlot}
      storytellerName={storytellerName}
      seats={players.map((p, i) => ({
        key: p.id,
        name: p.name,
        seatNumber: i + 1,
        dead: !appearsAlive(p),
      }))}
      onSeatTap={(index) => onPlayerTap(players[index]!.id)}
    />
  );
}
