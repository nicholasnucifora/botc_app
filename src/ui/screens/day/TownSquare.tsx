import type { ReactNode } from 'react';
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
  centre,
  onPlayerTap,
  onSwap,
  seat,
}: {
  state: GameState;
  centre?: ReactNode;
  onPlayerTap?: (playerId: PlayerId) => void;
  onSwap?: (from: PlayerId, to: PlayerId) => void;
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
      {...(onPlayerTap && { onSeatTap: (index: number) => onPlayerTap(players[index]!.id) })}
      {...(onSwap && {
        onSeatDrop: (from: number, to: number) => onSwap(players[from]!.id, players[to]!.id),
        dragGhost: 'name' as const,
      })}
    >
      {centre}
    </SeatCircle>
  );
}
