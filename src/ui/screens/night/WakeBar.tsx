import { usePlayerPhotos } from '../../../app/friends';
import type { GameState } from '../../../engine/model/state';
import type { PlayerId } from '../../../engine/model/types';
import { Avatar } from '../../components/Avatar';

/**
 * Who to go to for this step, big and at the top: photo (or initial), name and seat, so the
 * Storyteller never has to look it up.
 */
export function WakeBar({
  state,
  playerIds,
}: {
  state: GameState;
  playerIds: readonly PlayerId[];
}) {
  const players = playerIds.flatMap((id) => (state.players[id] ? [state.players[id]] : []));
  const photos = usePlayerPhotos(players);
  if (players.length === 0) return null;
  return (
    <section className="wake-bar" aria-label="Wake">
      <span className="wake-label">Wake</span>
      {players.map((p) => (
        <span key={p.id} className="wake-person">
          <Avatar name={p.name} {...(photos[p.id] && { photo: photos[p.id] })} size={44} />
          <span className="wake-name">
            <strong>{p.name}</strong>
            <span className="muted">seat {state.seats.indexOf(p.id) + 1}</span>
          </span>
        </span>
      ))}
    </section>
  );
}
