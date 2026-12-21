import type { ReactNode } from 'react';
import type { CharacterDef } from '../../data/schema';
import { CharacterGrid } from './CharacterGrid';
import { CharacterToken } from './CharacterToken';

/**
 * Choosing some extra characters (Fabled & Loric) in a pop-up: tap to add or remove, then Done.
 * Abilities stay hidden unless asked for ("Show abilities").
 */
export function CharactersPicker({
  title,
  hint,
  characters,
  chosen,
  chosenNote,
  setupOnly = [],
  onToggle,
  onClose,
}: {
  title: string;
  hint: ReactNode;
  characters: readonly CharacterDef[];
  /** The ids of the ones chosen so far. */
  chosen: readonly string[];
  /** Shown on the chosen ones, e.g. "In play". */
  chosenNote: string;
  /** Characters that can no longer be introduced once play has started. */
  setupOnly?: readonly string[];
  onToggle: (character: CharacterDef) => void;
  onClose: () => void;
}) {
  return (
    <div className="overlay extra-picker" role="dialog" aria-modal="true" aria-label={title}>
      <div className="overlay-header">
        <div className="grow" style={{ fontWeight: 600 }}>
          {title}
        </div>
        <button className="primary" onClick={onClose}>
          Done
        </button>
      </div>
      <div className="overlay-body extra-characters">
        <div className="muted" style={{ fontSize: '0.9rem' }}>
          {hint}
        </div>
        <CharacterGrid
          choices={characters.map((c) => ({
            character: c,
            selected: chosen.includes(c.id),
            disabled: setupOnly.includes(c.id),
            ...(setupOnly.includes(c.id) && { note: 'Setup only' }),
            ...(chosen.includes(c.id) && { note: chosenNote }),
          }))}
          onPick={onToggle}
        />
      </div>
    </div>
  );
}

/** The ones chosen, small, with a button to change them (in a pop-up). */
export function ChosenCharacters({
  title,
  hint,
  chosen,
  onEdit,
  children,
}: {
  title: string;
  children?: ReactNode;
  /** What they are, while there aren't any. */
  hint: string;
  chosen: readonly CharacterDef[];
  onEdit: () => void;
}) {
  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="row">
        <strong className="grow">{title}</strong>
        <button onClick={onEdit} aria-label={`${chosen.length ? 'Change' : 'Add'} ${title}`}>
          {chosen.length ? 'Change' : 'Add'}
        </button>
      </div>
      {chosen.length === 0 ? (
        <span className="muted" style={{ fontSize: '0.9rem' }}>
          {hint}
        </span>
      ) : (
        <div className="row" style={{ flexWrap: 'wrap', gap: 12 }}>
          {chosen.map((c) => (
            <span key={c.id} className="row" style={{ gap: 6 }}>
              <CharacterToken character={c} size={32} />
              {c.name}
            </span>
          ))}
        </div>
      )}
      {children}
    </section>
  );
}
