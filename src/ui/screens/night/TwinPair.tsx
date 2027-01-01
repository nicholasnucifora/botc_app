import { usePlayerPhotos } from '../../../app/friends';
import { getCharacter } from '../../../data/characters';
import type { GameState } from '../../../engine/model/state';
import type { ShowCard } from '../../../engine/night/behaviour';
import { playerLabel } from '../../../engine/selectors/players';
import { Avatar } from '../../components/Avatar';
import { CharacterToken } from '../../components/CharacterToken';

/** Both twins can read the same screen at the table. Only show tokens from the supplied card. */
export function TwinPair({
  state,
  people,
  prompt = false,
}: {
  state: GameState;
  people: ShowCard['people'];
  prompt?: boolean;
}) {
  const photos = usePlayerPhotos(people.flatMap((p) => state.players[p.playerId] ?? []));
  return (
    <div className="twin-pair" aria-live="polite">
      {prompt && <h1>Look at each other</h1>}
      {people.map(({ playerId, characterId }) => {
        const name = playerLabel(state, playerId);
        const photo = photos[playerId];
        const role = characterId ? getCharacter(characterId) : null;
        return (
          <div className="twin-person" key={playerId}>
            {role ? (
              <CharacterToken character={role} size="var(--twin-size)" tight />
            ) : (
              <Avatar name={name} {...(photo && { photo })} size={96} />
            )}
            <div className="twin-name">
              {role && photo && <Avatar name={name} photo={photo} size={32} />}
              <span>{name}</span>
            </div>
            {role && <div className="twin-character">{role.name}</div>}
          </div>
        );
      })}
    </div>
  );
}
