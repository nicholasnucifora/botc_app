import { CHARACTERS, getCharacter } from '../../../data/characters';
import type { CharacterId } from '../../../engine/model/types';
import { canAddFabled } from '../../../engine/characters/storyteller/deusExFiasco';
import { CharactersPicker, ChosenCharacters } from '../../components/CharactersPicker';
import { useGame } from '../../useGame';

/** Every Fabled, then every Loric, by name. */
const STORYTELLER_CHARACTERS = CHARACTERS.filter(
  (c) => c.team === 'fabled' || c.team === 'loric',
).sort((a, b) => (a.team === b.team ? a.name.localeCompare(b.name) : a.team === 'fabled' ? -1 : 1));

/**
 * Choosing Fabled and Loric: Storyteller characters that change the rules for everyone. For a
 * game, or for a bag being prepared.
 */
export function FabledLoricPicker({
  chosen,
  chosenNote,
  setupOnly = [],
  onToggle,
  onClose,
}: {
  chosen: readonly CharacterId[];
  /** Shown on the chosen ones, e.g. "In play". */
  chosenNote: string;
  setupOnly?: readonly string[];
  onToggle: (id: CharacterId) => void;
  onClose: () => void;
}) {
  return (
    <CharactersPicker
      title="Fabled & Loric"
      hint="Storyteller characters that change the rules for everyone. Tap to add or remove."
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
  chosen,
  onEdit,
}: {
  chosen: readonly CharacterId[];
  onEdit: () => void;
}) {
  return (
    <ChosenCharacters
      title="Fabled & Loric"
      hint="Optional: Storyteller characters that change the rules for everyone."
      chosen={chosen.map(getCharacter)}
      onEdit={onEdit}
    />
  );
}

/** Adds or removes this game's Fabled and Loric. */
export function StorytellerCharactersPicker({ onClose }: { onClose: () => void }) {
  const { state, dispatch } = useGame();
  const inPlay = state.storytellerCharacters;
  return (
    <FabledLoricPicker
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
  const { state } = useGame();
  return <FabledLoricRow chosen={state.storytellerCharacters} onEdit={onEdit} />;
}
