import { Fragment } from 'react';
import { usePlayerPhotos } from '../../app/friends';
import { getCharacter } from '../../data/characters';
import type { NotePart } from '../../engine/day/note';
import type { GameState, PlayerState } from '../../engine/model/state';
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
  const players = parts.flatMap((p): PlayerState[] =>
    typeof p !== 'string' && 'player' in p && state.players[p.player]
      ? [state.players[p.player]!]
      : [],
  );
  const photos = usePlayerPhotos(players);
  return parts.map((part, i) => {
    if (typeof part === 'string') return <Fragment key={i}>{part}</Fragment>;
    if ('character' in part) {
      return (
        <span key={i} className="note-icon">
          <CharacterToken character={getCharacter(part.character)} size={24} tight />
        </span>
      );
    }
    const player = state.players[part.player];
    if (!player) return <Fragment key={i}>?</Fragment>;
    const icon = (part.role ?? roleIcons) && player.characterId;
    const photo = photos[player.id];
    return (
      <span key={i} className="note-player">
        {icon && (
          <CharacterToken
            character={getCharacter(player.characterId!)}
            alignment={alignmentOf(player)}
            size={24}
            tight
          />
        )}
        {/* Without the icon, a face (or initial) makes them easy to spot. */}
        {!icon && <Avatar name={player.name} {...(photo && { photo })} size={24} />}
        <strong>{player.name}</strong>
        {icon && photo && <Avatar name={player.name} photo={photo} size={24} />}
      </span>
    );
  });
}
