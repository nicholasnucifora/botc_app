import { getCharacter } from '../../../data/characters';
import { gameScript } from '../../../engine/setup/bootlegger';
import type { GameState } from '../../../engine/model/state';
import type { CharacterId } from '../../../engine/model/types';
import { startingAlignment } from '../../../engine/model/types';
import type { Answer } from '../../../engine/night/behaviour';
import { CharacterGrid } from '../../components/CharacterGrid';
import { ReferenceNote } from './AnswerPicker';

const side = (id: CharacterId) => startingAlignment(getCharacter(id).team);

/**
 * The Dreamer's 2 tokens: 1 good (Townsfolk or Outsider) and 1 evil (Minion or Demon). For a
 * sober player one must be the true character; under the Vortox neither may be; drunk or
 * poisoned, anything goes. Tapping a token replaces the one on its side.
 */
export function PairPicker({
  state,
  answer,
  value,
  onChange,
}: {
  state: GameState;
  answer: Answer<CharacterId>;
  value: readonly CharacterId[];
  onChange: (pair: CharacterId[]) => void;
}) {
  const avoid = answer.avoid ?? [];
  const choices = gameScript(state).characterIds.filter((id) => side(id) !== null);
  const good = value.find((id) => side(id) === 'good');
  const evil = value.find((id) => side(id) === 'evil');
  const pick = (id: CharacterId) =>
    onChange(side(id) === 'good' ? [id, ...(evil ? [evil] : [])] : [...(good ? [good] : []), id]);
  const actual = answer.truth !== null && value.includes(answer.truth);
  const alternative = answer.options.find((o) => value.includes(o.value));
  const missingTruth = answer.truth !== null && good && evil && !actual && !alternative;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="section-title" style={{ margin: 0 }}>
        Tokens to show: 1 good and 1 evil
      </div>
      {answer.truth !== null ? (
        <p className="notice ok">
          {answer.options.length ? (
            <>
              Use the {getCharacter(answer.truth).name} or decide which highlighted alternative they
              register as. Pick the other token from the opposite side.
            </>
          ) : (
            <>
              Include the {getCharacter(answer.truth).name} and any character from the opposite
              side.
            </>
          )}
        </p>
      ) : (
        <>
          {answer.note && <p className="notice warning">{answer.note}</p>}
          {answer.reference && (
            <ReferenceNote
              text={getCharacter(answer.reference).name}
              forbidden={avoid.length > 0}
            />
          )}
        </>
      )}
      <p className="notice info">
        Chosen: {good ? getCharacter(good).name : '(good token)'} and{' '}
        {evil ? getCharacter(evil).name : '(evil token)'}.
      </p>
      {!actual && alternative && <p className="notice info">{alternative.reason}</p>}
      {missingTruth && (
        <p className="notice warning">
          Neither is their real character, so this isn't true for a sober, healthy player.
        </p>
      )}
      <CharacterGrid
        choices={choices.map((id) => ({
          character: getCharacter(id),
          selected: value.includes(id),
          disabled: avoid.includes(id),
          ...(id === answer.truth
            ? { note: 'True ✓' }
            : answer.options.some((o) => o.value === id)
              ? { note: 'May register' }
              : avoid.includes(id)
                ? { note: 'Not allowed' }
                : {}),
        }))}
        onPick={(c) => pick(c.id)}
      />
    </div>
  );
}
