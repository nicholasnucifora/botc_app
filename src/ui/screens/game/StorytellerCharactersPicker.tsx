import { CHARACTERS, getCharacter } from '../../../data/characters';
import type { CharacterId } from '../../../engine/model/types';
import { CharacterGrid } from '../../components/CharacterGrid';
import { CharacterToken } from '../../components/CharacterToken';
import { useGame } from '../../useGame';

/** Every Fabled, then every Loric, by name. */
const STORYTELLER_CHARACTERS = CHARACTERS.filter(
  (c) => c.team === 'fabled' || c.team === 'loric',
).sort((a, b) => (a.team === b.team ? a.name.localeCompare(b.name) : a.team === 'fabled' ? -1 : 1));

/**
 * Choosing Fabled and Loric: Storyteller characters that change the rules for everyone. For a
 * game, or for a bag being prepared. Abilities stay hidden unless asked for ("Show abilities").
 */
export function FabledLoricPicker({
  chosen,
  chosenNote,
  onToggle,
  onClose,
}: {
  chosen: readonly CharacterId[];
  /** Shown on the chosen ones, e.g. "In play". */
  chosenNote: string;
  onToggle: (id: CharacterId) => void;
  onClose: () => void;
}) {
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Fabled and Loric">
      <div className="overlay-header">
        <div className="grow" style={{ fontWeight: 600 }}>
          Fabled &amp; Loric
        </div>
        <button className="primary" onClick={onClose}>
          Done
        </button>
      </div>
      <div className="overlay-body">
        <p className="muted" style={{ margin: 0, fontSize: '0.9rem' }}>
          Storyteller characters that change the rules for everyone. Tap to add or remove.
        </p>
        <CharacterGrid
          choices={STORYTELLER_CHARACTERS.map((c) => ({
            character: c,
            selected: chosen.includes(c.id),
            ...(chosen.includes(c.id) && { note: chosenNote }),
          }))}
          onPick={(c) => onToggle(c.id)}
        />
      </div>
    </div>
  );
}

/** The Fabled and Loric chosen, small, with a button to change them. */
export function FabledLoricRow({
  chosen,
  onEdit,
}: {
  chosen: readonly CharacterId[];
  onEdit: () => void;
}) {
  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="row">
        <strong className="grow">Fabled &amp; Loric</strong>
        <button onClick={onEdit}>{chosen.length ? 'Change' : 'Add'}</button>
      </div>
      {chosen.length === 0 ? (
        <span className="muted" style={{ fontSize: '0.9rem' }}>
          Optional: Storyteller characters that change the rules for everyone.
        </span>
      ) : (
        <div className="row" style={{ flexWrap: 'wrap', gap: 12 }}>
          {chosen.map((id) => (
            <span key={id} className="row" style={{ gap: 6 }}>
              <CharacterToken character={getCharacter(id)} size={32} />
              {getCharacter(id).name}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

/** Adds or removes this game's Fabled and Loric. */
export function StorytellerCharactersPicker({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useGame();
  const inPlay = state.storytellerCharacters;
  return (
    <FabledLoricPicker
      chosen={inPlay}
      chosenNote="In play"
      onToggle={(id) =>
        dispatch(
          inPlay.includes(id)
            ? { type: 'StorytellerCharacterRemoved', characterId: id }
            : { type: 'StorytellerCharacterAdded', characterId: id },
        )
      }
      onClose={onClose}
    />
  );
}

/** This game's Fabled and Loric, small, with a button to change them. */
export function StorytellerCharactersRow({ onEdit }: { onEdit: () => void }) {
  const { state } = useGame();
  return <FabledLoricRow chosen={state.storytellerCharacters} onEdit={onEdit} />;
}
