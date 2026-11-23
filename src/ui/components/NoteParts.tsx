import { Fragment, type ReactNode } from 'react';
import { usePlayerPhotos } from '../../app/friends';
import { getCharacter } from '../../data/characters';
import { playersOf, type NotePart } from '../../engine/day/note';
import type { GameState } from '../../engine/model/state';
import { alignmentOf } from '../../engine/selectors/players';
import { Avatar } from './Avatar';
import { CharacterToken } from './CharacterToken';
import { splitTerms } from '../../data/guide/terms';
import { TermPieces } from './Terms';

/**
 * A note's words, with players and characters drawn in: a player as their name and photo (with
 * their character's icon where it helps), a character as its icon. Skimmable, and no seat numbers.
 */
export function NoteParts({
  parts,
  state,
  roleIcons = true,
  terms = false,
}: {
  parts: readonly NotePart[];
  state: GameState;
  /** Show each player's character icon (the day's notes); otherwise only where a part asks. */
  roleIcons?: boolean;
  /** Dot the words that need explaining ("dusk", "register as"): not inside buttons. */
  terms?: boolean;
}) {
  const players = playersOf(parts).flatMap((id) => (state.players[id] ? [state.players[id]] : []));
  const photos = usePlayerPhotos(players);
  // Each word is dotted only the first time it comes up in the note.
  const used = new Set<string>();
  const draw = (list: readonly NotePart[]): ReactNode[] =>
    list.map((part, i) => {
      if (typeof part === 'string') {
        return terms ? (
          <TermPieces key={i} pieces={splitTerms(part, 'app', used)} />
        ) : (
          <Fragment key={i}>{part}</Fragment>
        );
      }
      if ('em' in part) {
        return (
          <strong key={i} className={`note-em ${part.tone}`}>
            {draw(part.em)}
          </strong>
        );
      }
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
  return draw(parts);
}
