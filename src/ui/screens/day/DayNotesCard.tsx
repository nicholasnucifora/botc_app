import { DayReminders } from '../../components/DayReminders';
import { useRedesign } from '../../redesign';
import { useState } from 'react';
import type { DayNotice, NoteAct, NoteMark } from '../../../engine/day/notices';
import type { GameState } from '../../../engine/model/state';
import { NoteParts } from '../../components/NoteParts';

/**
 * Things to keep an eye on in this part of the day: while everyone talks, or in nominations.
 * Players show as their character's icon, name and photo, so the notes stay short. A note about
 * something to record (the Slayer's shot, the Virgin) has its button right there, and sometimes a
 * small link that records something at once (the Gunslinger didn't shoot).
 */
export function DayNotesCard({
  state,
  notes,
  onAct,
  onMark,
}: {
  state: GameState;
  notes: DayNotice[];
  onAct: (act: NoteAct) => void;
  onMark: (mark: NoteMark) => void;
}) {
  const modern = useRedesign();
  const [open, setOpen] = useState(true);
  if (notes.length === 0) return null;
  if (modern)
    return (
      <DayReminders
        items={notes.map((n) => ({
          icon: n.characterId,
          act: n.act,
          mark: n.mark,
          priority: n.tone === 'warning',
          content: <NoteParts parts={n.parts} state={state} roleIcons={false} />,
        }))}
        onAct={onAct}
        onMark={onMark}
      />
    );

  return (
    <section
      className="card day-notes"
      style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
    >
      <button
        className="row"
        style={{ background: 'none', border: 'none', padding: 0, minHeight: 0, textAlign: 'left' }}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <strong className="grow">
          Things to watch
          {(state.nominationsOpen ? ' in nominations' : '') + ' (' + notes.length + ')'}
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
                <NoteParts parts={note.parts} state={state} />
              </span>
              {(note.act || note.mark) && (
                <span className="day-note-actions">
                  {note.mark && (
                    <button className="link-button" onClick={() => onMark(note.mark!)}>
                      {note.mark.label}
                    </button>
                  )}
                  {note.act && (
                    <button className="chip" onClick={() => onAct(note.act!)}>
                      {note.act.label}
                    </button>
                  )}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
