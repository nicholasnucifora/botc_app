import { usePlayerPhotos } from '../../../app/friends';
import type { GameState } from '../../../engine/model/state';
import type { PlayerId } from '../../../engine/model/types';
import { Avatar } from '../../components/Avatar';

/**
 * Who to go to for this step, big and at the top: photo (or initial) and name, so the
 * Storyteller never has to look it up (the grimoire below shows where they sit). For a step
 * where you decide without waking anyone (the Barista, the Gossip), whose step it is, to leave
 * asleep.
 */
export function WakeBar({
  state,
  playerIds,
  asleep = false,
  prompt,
}: {
  state: GameState;
  playerIds: readonly PlayerId[];
  asleep?: boolean;
  /** Instructions for this list, e.g. when the players must be woken separately. */
  prompt?: string;
}) {
  const players = playerIds.flatMap((id) => (state.players[id] ? [state.players[id]] : []));
  const photos = usePlayerPhotos(players);
  if (players.length === 0) return null;
  return (
    <section className="wake-bar" aria-label={prompt ?? (asleep ? "Don't wake" : 'Wake')}>
      {prompt ? (
        <strong style={{ flexBasis: '100%' }}>{prompt}</strong>
      ) : (
        <span className="wake-label">{asleep ? "Don't wake" : 'Wake'}</span>
      )}
      {players.map((p) => (
        <span key={p.id} className="wake-person">
          <Avatar name={p.name} {...(photos[p.id] && { photo: photos[p.id] })} size={44} />
          <span className="wake-name">
            <strong>{p.name}</strong>
          </span>
        </span>
      ))}
    </section>
  );
}
