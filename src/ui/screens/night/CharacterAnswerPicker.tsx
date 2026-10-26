import { getCharacter } from '../../../data/characters';
import type { GameState } from '../../../engine/model/state';
import type { CharacterId } from '../../../engine/model/types';
import type { Answer } from '../../../engine/night/behaviour';
import { characterChoices } from '../../../engine/night/characterInfo';
import { CharacterGrid } from '../../components/CharacterGrid';
import { ReferenceNote } from './AnswerPicker';

/**
 * Picks the character token to show (Ravenkeeper, Undertaker, Harlot). For a sober, healthy
 * player the true character is marked, plus any the Spy or Recluse might register as. When the
 * truth isn't required (drunk, poisoned) or allowed (the Vortox), it's shown for reference and
 * a few believable tokens are suggested.
 */
export function CharacterAnswerPicker({
  state,
  answer,
  value,
  onChange,
}: {
  state: GameState;
  answer: Answer<CharacterId>;
  value: CharacterId | null;
  onChange: (characterId: CharacterId) => void;
}) {
  const reason = (id: CharacterId) => answer.options.find((o) => o.value === id)?.reason;
  const avoid = answer.avoid ?? [];
  const suggested = (id: CharacterId) => answer.suggestions?.some((s) => s.value === id) ?? false;
  const legal = answer.truth === null || value === answer.truth || (value && reason(value));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="section-title" style={{ margin: 0 }}>
        Character to show
      </div>
      {answer.truth === null ? (
        <>
          {answer.note && <p className="notice warning">{answer.note}</p>}
          {answer.reference && (
            <ReferenceNote
              text={getCharacter(answer.reference).name}
              forbidden={avoid.length > 0}
            />
          )}
          {!answer.note && !answer.reference && (
            <p className="notice warning">No suggestion: it's your call.</p>
          )}
        </>
      ) : (
        <p className="notice ok">True answer: {getCharacter(answer.truth).name}</p>
      )}
      {answer.options.length > 0 && (
        <p className="notice warning">
          Your call: they might register as another character. Those are marked "Allowed".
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
          disabled: avoid.includes(id),
          ...(id === answer.truth
            ? { note: 'True ✓' }
            : reason(id)
              ? { note: 'Allowed' }
              : avoid.includes(id)
                ? { note: 'Not allowed' }
                : suggested(id)
                  ? { note: 'Suggested' }
                  : {}),
        }))}
        onPick={(c) => onChange(c.id)}
      />
    </div>
  );
}
