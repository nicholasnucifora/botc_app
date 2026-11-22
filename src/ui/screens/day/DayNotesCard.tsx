import { Fragment, useState } from 'react';
import { usePlayerPhotos } from '../../../app/friends';
import { getCharacter } from '../../../data/characters';
import type { NotePart } from '../../../engine/day/note';
import { dayNotices, type NoteAct } from '../../../engine/day/notices';
import type { GameState } from '../../../engine/model/state';
import { alignmentOf } from '../../../engine/selectors/players';
import { Avatar } from '../../components/Avatar';
import { CharacterToken } from '../../components/CharacterToken';

/**
 * Things to keep an eye on in this part of the day: while everyone talks, or in nominations.
 * Players show as their character's icon, name and photo, so the notes stay short. A note about
 * something to record (the Slayer's shot, the Virgin) has its button right there.
 */
export function DayNotesCard({
  state,
  onAct,
}: {
  state: GameState;
  onAct: (act: NoteAct) => void;
}) {
  const notes = dayNotices(state);
  const [open, setOpen] = useState(true);
  const mentioned = [
    ...new Set(
      notes.flatMap((n) =>
        n.parts.flatMap((p) => (typeof p !== 'string' && 'player' in p ? [p.player] : [])),
      ),
    ),
  ].flatMap((id) => state.players[id] ?? []);
  const photos = usePlayerPhotos(mentioned);
  if (notes.length === 0) return null;

  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <button
        className="row"
        style={{ background: 'none', border: 'none', padding: 0, minHeight: 0, textAlign: 'left' }}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <strong className="grow">
          Things to watch{state.nominationsOpen ? ' in nominations' : ''} ({notes.length})
        </strong>
        <span className="muted" aria-hidden="true">
          {open ? '▲' : '▼'}
        </span>
      </button>
      {open && (
        <ul className="list">
          {notes.map((note, i) => (
            <li
              key={i}
              className={`notice day-note ${note.tone === 'warning' ? 'warning' : 'info'}`}
            >
              <span>
                <NoteParts parts={note.parts} state={state} photos={photos} />
              </span>
              {note.act && (
                <button className="chip" onClick={() => onAct(note.act!)}>
                  {note.act.label}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** A note's words, with players and characters drawn in. */
function NoteParts({
  parts,
  state,
  photos,
}: {
  parts: readonly NotePart[];
  state: GameState;
  photos: Record<string, string>;
}) {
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
    return (
      <span key={i} className="note-player">
        {player.characterId && (
          <CharacterToken
            character={getCharacter(player.characterId)}
            alignment={alignmentOf(player)}
            size={24}
            tight
          />
        )}
        <strong>{player.name}</strong>
        {photos[player.id] && <Avatar name={player.name} photo={photos[player.id]} size={24} />}
      </span>
    );
  });
}
