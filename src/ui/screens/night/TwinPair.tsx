import { usePlayerPhotos } from '../../../app/friends';
import { getCharacter } from '../../../data/characters';
import type { GameState } from '../../../engine/model/state';
import type { ShowCard } from '../../../engine/night/behaviour';
import { playerLabel } from '../../../engine/selectors/players';
import { Avatar } from '../../components/Avatar';
import { CharacterToken } from '../../components/CharacterToken';
import { Icon } from '../../components/LineIcon';

/** Same positions for eye contact and the character reveal. Only show tokens from the supplied card. */
export function TwinPair({
  state,
  people,
  revealed,
}: {
  state: GameState;
  people: ShowCard['people'];
  revealed: boolean;
}) {
  const photos = usePlayerPhotos(people.flatMap((p) => state.players[p.playerId] ?? []));
  return (
    <div className={revealed ? 'twin-pair revealed' : 'twin-pair meeting'} aria-live="polite">
      {!revealed && <h1>Look at each other</h1>}
      {people.map(({ playerId, characterId }) => {
        const name = playerLabel(state, playerId);
        const photo = photos[playerId];
        const role = revealed && characterId ? getCharacter(characterId) : null;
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
      {!revealed && <Icon name="eye" size={26} />}
    </div>
  );
}
