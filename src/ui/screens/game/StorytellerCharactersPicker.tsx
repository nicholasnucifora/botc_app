import { CHARACTERS, getCharacter } from '../../../data/characters';
import { CharacterGrid } from '../../components/CharacterGrid';
import { CharacterToken } from '../../components/CharacterToken';
import { useGame } from '../../useGame';

/** Every Fabled, then every Loric, by name. */
const STORYTELLER_CHARACTERS = CHARACTERS.filter(
  (c) => c.team === 'fabled' || c.team === 'loric',
).sort((a, b) => (a.team === b.team ? a.name.localeCompare(b.name) : a.team === 'fabled' ? -1 : 1));

/**
 * Adds or removes Fabled and Loric: Storyteller characters that change the rules for everyone.
 * Abilities stay hidden unless asked for ("Show abilities").
 */
export function StorytellerCharactersPicker({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useGame();
  const inPlay = new Set(state.storytellerCharacters);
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
            selected: inPlay.has(c.id),
            ...(inPlay.has(c.id) && { note: 'In play' }),
          }))}
          onPick={(c) =>
            dispatch(
              inPlay.has(c.id)
                ? { type: 'StorytellerCharacterRemoved', characterId: c.id }
                : { type: 'StorytellerCharacterAdded', characterId: c.id },
            )
          }
        />
      </div>
    </div>
  );
}

/** The Fabled and Loric in play, small, with a button to change them. */
export function StorytellerCharactersRow({ onEdit }: { onEdit: () => void }) {
  const { state } = useGame();
  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="row">
        <strong className="grow">Fabled &amp; Loric</strong>
        <button onClick={onEdit}>{state.storytellerCharacters.length ? 'Change' : 'Add'}</button>
      </div>
      {state.storytellerCharacters.length === 0 ? (
        <span className="muted" style={{ fontSize: '0.9rem' }}>
          Optional: Storyteller characters that change the rules for everyone.
        </span>
      ) : (
        <div className="row" style={{ flexWrap: 'wrap', gap: 12 }}>
          {state.storytellerCharacters.map((id) => (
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
