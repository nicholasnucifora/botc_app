import { CHARACTERS, getCharacter } from '../../../data/characters';
import type { Script } from '../../../data/scripts';
import { isManualExtra, publicJinxes, scriptExtras } from '../../../engine/setup/jinxes';
import { CharacterToken } from '../../components/CharacterToken';
import { JinxList } from '../../components/JinxList';
import type { CharacterId } from '../../../engine/model/types';
import { canAddFabled } from '../../../engine/characters/storyteller/deusExFiasco';
import { CharactersPicker, ChosenCharacters } from '../../components/CharactersPicker';
import { useGame } from '../../useGame';

/** Only optional picks. The script supplies its own Djinn. */
const STORYTELLER_CHARACTERS = CHARACTERS.filter(
  (c) => (c.team === 'fabled' || c.team === 'loric') && isManualExtra(c.id),
).sort((a, b) => (a.team === b.team ? a.name.localeCompare(b.name) : a.team === 'fabled' ? -1 : 1));

/**
 * Choosing Fabled and Loric: Storyteller characters that change the rules for everyone. For a
 * game, or for a bag being prepared.
 */
export function FabledLoricPicker({
  script,
  chosen,
  chosenNote,
  setupOnly = [],
  onToggle,
  onClose,
}: {
  script: Script;
  chosen: readonly CharacterId[];
  /** Shown on the chosen ones, e.g. "In play". */
  chosenNote: string;
  setupOnly?: readonly string[];
  onToggle: (id: CharacterId) => void;
  onClose: () => void;
}) {
  const pairs = publicJinxes(script);
  return (
    <CharactersPicker
      title="Fabled & Loric"
      hint={
        <>
          <div className="row">
            <CharacterToken character={getCharacter('djinn')} size={34} tight />
            <div>
              <strong>Djinn · Automatic</strong>
              <br />
              {pairs.length === 0
                ? `No jinxes on ${script.name}.`
                : pairs.length === 1
                  ? 'One jinx on this sheet.'
                  : `${pairs.length} jinxes on this sheet.`}
            </div>
          </div>
          {pairs.length > 0 && (
            <details className="jinx-preview">
              <summary>Read the {pairs.length === 1 ? 'rule' : 'rules'}</summary>
              <JinxList pairs={pairs} />
            </details>
          )}
        </>
      }
      characters={STORYTELLER_CHARACTERS}
      chosen={chosen}
      chosenNote={chosenNote}
      setupOnly={setupOnly}
      onToggle={(c) => onToggle(c.id)}
      onClose={onClose}
    />
  );
}

/** The Fabled and Loric chosen, small, with a button to change them. */
export function FabledLoricRow({
  script,
  chosen,
  onEdit,
}: {
  script: Script;
  chosen: readonly CharacterId[];
  onEdit: () => void;
}) {
  return (
    <ChosenCharacters
      title="Fabled & Loric"
      hint="Optional: Storyteller characters that change the rules for everyone."
      chosen={scriptExtras(script, chosen).map(getCharacter)}
      onEdit={onEdit}
    />
  );
}

/** Adds or removes this game's Fabled and Loric. */
export function StorytellerCharactersPicker({ onClose }: { onClose: () => void }) {
  const { state, script, dispatch } = useGame();
  const inPlay = state.storytellerCharacters;
  return (
    <FabledLoricPicker
      script={script}
      chosen={inPlay}
      setupOnly={STORYTELLER_CHARACTERS.filter(
        (c) => !inPlay.includes(c.id) && !canAddFabled(state, c.id),
      ).map((c) => c.id)}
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
  const { state, script } = useGame();
  return <FabledLoricRow script={script} chosen={state.storytellerCharacters} onEdit={onEdit} />;
}
