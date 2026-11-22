import { usePlayerPhotos } from '../../../app/friends';
import { useGameStorytellerName } from '../../../app/storyteller';
import type { GameState, PlayerState } from '../../../engine/model/state';
import type { PlayerId } from '../../../engine/model/types';
import { appearsAlive, seatedPlayers } from '../../../engine/selectors/players';
import { SeatCircle, type SeatView } from '../../components/SeatCircle';

/**
 * The circle as everyone at the table sees it: names, and who is dead. No characters,
 * reminders or bluffs, so the phone can lie on the table as a timer. Anything added per seat
 * has to be public too (who voted, what the Juggler guessed).
 */
export function TownSquare({
  state,
  onPlayerTap,
  seat,
}: {
  state: GameState;
  onPlayerTap: (playerId: PlayerId) => void;
  seat?: (player: PlayerState) => Partial<SeatView>;
}) {
  const storytellerName = useGameStorytellerName(state);
  const players = seatedPlayers(state);
  const photos = usePlayerPhotos(players);
  return (
    <SeatCircle
      storytellerSlot={state.storytellerSlot}
      storytellerName={storytellerName}
      seats={players.map((p, i) => ({
        key: p.id,
        name: p.name,
        seatNumber: i + 1,
        dead: !appearsAlive(p),
        ...(photos[p.id] && { photo: photos[p.id] }),
        ...seat?.(p),
      }))}
      onSeatTap={(index) => onPlayerTap(players[index]!.id)}
    />
  );
}
