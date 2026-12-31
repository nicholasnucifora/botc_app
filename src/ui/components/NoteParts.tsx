import { Fragment, type ReactNode } from 'react';
import { usePlayerPhotos } from '../../app/friends';
import { getCharacter } from '../../data/characters';
import { playersOf, wins, type NotePart } from '../../engine/day/note';
import type { GameState } from '../../engine/model/state';
import { alignmentOf } from '../../engine/selectors/players';
import { Avatar } from './Avatar';
import { CharacterToken } from './CharacterToken';

/**
 * A note's words, with players and characters drawn in: a player as their name and photo (with
 * their character's icon where it helps), a character as its icon. Skimmable, and no seat numbers.
 */
export function NoteParts({
  parts,
  state,
  roleIcons = true,
}: {
  parts: readonly NotePart[];
  state: GameState;
  /** Show each player's character icon (the day's notes); otherwise only where a part asks. */
  roleIcons?: boolean;
}) {
  const players = playersOf(parts).flatMap((id) => (state.players[id] ? [state.players[id]] : []));
  const photos = usePlayerPhotos(players);
  const draw = (list: readonly NotePart[]): ReactNode[] =>
    list.map((part, i) => {
      if (typeof part === 'string') return <Fragment key={i}>{part}</Fragment>;
      if ('em' in part) {
        return (
          <strong
            key={i}
            className={'note-em ' + part.tone + (part.em.includes(wins('good')) ? ' good-win' : '')}
          >
            {draw(part.em)}
          </strong>
        );
      }
      if ('character' in part) {
        const character = getCharacter(part.character);
        return (
          <span key={i} className={part.named ? 'note-player' : 'note-icon'}>
            <CharacterToken character={character} size={24} tight />
            {part.named && <strong>{character.name}</strong>}
          </span>
        );
      }
      const player = state.players[part.player];
      if (!player) return <Fragment key={i}>?</Fragment>;
      const { characterId, alignment } = part.as ?? {
        characterId: player.characterId,
        alignment: alignmentOf(player),
      };
      const icon = (part.role ?? roleIcons) && characterId;
      const photo = photos[player.id];
      return (
        <span key={i} className="note-player">
          {icon && (
            <CharacterToken character={getCharacter(icon)} alignment={alignment} size={24} tight />
          )}
          {/* Without the icon, a face (or initial) makes them easy to spot. */}
          {!icon && <Avatar name={player.name} {...(photo && { photo })} size={24} />}
          <strong>{player.name}</strong>
          {icon && photo && <Avatar name={player.name} photo={photo} size={24} />}
        </span>
      );
    });
  return draw(parts);
}
