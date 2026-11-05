import { useState } from 'react';
import { getCharacter } from '../../../data/characters';
import { dayNotices } from '../../../engine/day/notices';
import type { GameState } from '../../../engine/model/state';
import { CharacterToken } from '../../components/CharacterToken';

/** Things to keep an eye on in this part of the day: while everyone talks, or in nominations. */
export function DayNotesCard({ state }: { state: GameState }) {
  const notes = dayNotices(state);
  const [open, setOpen] = useState(true);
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
              className={`row notice ${note.tone === 'warning' ? 'warning' : 'info'}`}
              style={{ alignItems: 'flex-start', fontWeight: 400 }}
            >
              <CharacterToken character={getCharacter(note.characterId)} size={30} />
              <span className="grow">{note.text}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
