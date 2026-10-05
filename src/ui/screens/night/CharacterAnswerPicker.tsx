import { getCharacter } from '../../../data/characters';
import type { GameState } from '../../../engine/model/state';
import type { CharacterId } from '../../../engine/model/types';
import type { Answer } from '../../../engine/night/behaviour';
import { characterChoices } from '../../../engine/night/characterInfo';
import { CharacterGrid } from '../../components/CharacterGrid';
import { ReferenceNote } from './AnswerPicker';

/**
 * Picks the character token to show (Ravenkeeper, Undertaker). For a sober, healthy player the
 * true character is marked, plus any the Spy or Recluse might register as. For a drunk or
 * poisoned one nothing is suggested.
 */
export function CharacterAnswerPicker({
  state,
  answer,
  reference = null,
  value,
  onChange,
}: {
  state: GameState;
  answer: Answer<CharacterId>;
  /** For a drunk or poisoned player: the true character, for reference only. */
  reference?: CharacterId | null;
  value: CharacterId | null;
  onChange: (characterId: CharacterId) => void;
}) {
  const reason = (id: CharacterId) => answer.options.find((o) => o.value === id)?.reason;
  const legal = answer.truth === null || value === answer.truth || (value && reason(value));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="section-title" style={{ margin: 0 }}>
        Character to show
      </div>
      {answer.truth === null ? (
        <>
          <p className="notice warning">No suggestion: they're drunk or poisoned. Your call.</p>
          {reference !== null && <ReferenceNote text={getCharacter(reference).name} />}
        </>
      ) : (
        <p className="notice ok">True answer: {getCharacter(answer.truth).name}</p>
      )}
      {answer.options.length > 0 && (
        <p className="notice info">
          They might register as another character (your call): those are marked "Allowed".
        </p>
      )}
      {value !== null && reason(value) && <p className="notice info">{reason(value)}.</p>}
      {value !== null && !legal && (
        <p className="notice warning">
          {getCharacter(value).name} isn't true for a sober, healthy player. Are you sure?
        </p>
      )}
      <CharacterGrid
        choices={characterChoices(state).map((id) => ({
          character: getCharacter(id),
          selected: value === id,
          ...(id === answer.truth ? { note: 'True ✓' } : reason(id) ? { note: 'Allowed' } : {}),
        }))}
        onPick={(c) => onChange(c.id)}
      />
    </div>
  );
}
