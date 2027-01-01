import { Icon } from './LineIcon';
import { usePlayerPhotos } from '../../app/friends';
import { useGameStoryteller, useGameStorytellerName } from '../../app/storyteller';
import { appearsAlive, seatedPlayers } from '../../engine/selectors/players';
import type { GameState } from '../../engine/model/state';
import { PopupCircle, type CircleOptions } from './PopupCircle';
import { storytellerSlotFor } from './seatLayout';
export function GameCircle({
  state,
  guest,
  ...options
}: Omit<CircleOptions, 'players'> & {
  state: GameState;
  guest?: { index: number; name: string; photo?: string | undefined } | undefined;
}) {
  const people = seatedPlayers(state);
  const players = people.map((p) => ({ id: p.id, name: p.name, alive: appearsAlive(p) }));
  const photos = usePlayerPhotos(people);
  const host = useGameStoryteller(state);
  const hostName = useGameStorytellerName(state);
  const temporaryId = 'incoming-' + state.id;
  if (guest) players.splice(guest.index, 0, { id: temporaryId, name: guest.name, alive: true });
  const rotation =
    storytellerSlotFor(players.length, state.storytellerSlot) -
    Math.floor((players.length + 1) / 2);
  return (
    <PopupCircle
      {...options}
      host={hostName}
      rotation={rotation}
      players={players}
      picked={guest ? [temporaryId] : (options.picked ?? [])}
      portrait={(name, id) => {
        const photo = id === temporaryId ? guest?.photo : id ? photos[id] : host?.photo;
        return photo ? (
          <img className="face" src={photo} alt="" />
        ) : (
          <span className="face">
            {name.charAt(0).toUpperCase() || <Icon name="book" size={16} />}
          </span>
        );
      }}
    />
  );
}
