import { useState } from 'react';
import { fiddlerAnnouncement } from '../../../engine/setup/announcements';
import { Sheet } from '../../components/Sheet';
import { CHARACTERS, getCharacter } from '../../../data/characters';
import type { Script } from '../../../data/scripts';
import { isManualExtra, publicJinxes, scriptExtras } from '../../../engine/setup/jinxes';
import { CharacterToken } from '../../components/CharacterToken';
import { JinxList } from '../../components/JinxList';
import type { CharacterId } from '../../../engine/model/types';
import { canAddFabled } from '../../../engine/characters/storyteller/deusExFiasco';
import { ivoryBagNote } from '../../../engine/characters/storyteller/spiritOfIvory';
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
  playerCount,
  onEdit,
}: {
  script: Script;
  chosen: readonly CharacterId[];
  playerCount: number;
  onEdit: () => void;
}) {
  const ivory = chosen.includes('spiritofivory') && ivoryBagNote(playerCount);
  return (
    <ChosenCharacters
      title="Fabled & Loric"
      hint="Optional: Storyteller characters that change the rules for everyone."
      chosen={scriptExtras(script, chosen).map(getCharacter)}
      onEdit={onEdit}
    >
      {ivory && (
        <div className="muted">
          {chosen.length > 1 && 'Spirit of Ivory · '}
          {ivory}
        </div>
      )}
    </ChosenCharacters>
  );
}

/** Adds or removes this game's Fabled and Loric. */
export function StorytellerCharactersPicker({ onClose }: { onClose: () => void }) {
  const { state, script, dispatch } = useGame();
  const inPlay = state.storytellerCharacters;
  const [hadFiddler] = useState(inPlay.includes('fiddler'));
  const [announce, setAnnounce] = useState(false);
  if (announce)
    return (
      <Sheet label="Announce the Fiddler" onClose={onClose}>
        <strong>Read aloud · Fiddler</strong>
        <div>{fiddlerAnnouncement.words}</div>
        <div className="muted">
          {fiddlerAnnouncement.prompt} When it’s time, choose Fiddler contest under What happened
          today?
        </div>
        <button onClick={onClose}>Continue playing</button>
      </Sheet>
    );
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
      onClose={() => {
        if (state.phase.kind !== 'setup' && !hadFiddler && inPlay.includes('fiddler'))
          setAnnounce(true);
        else onClose();
      }}
    />
  );
}

/** This game's Fabled and Loric, small, with a button to change them. */
export function StorytellerCharactersRow({
  playerCount,
  onEdit,
}: {
  playerCount: number;
  onEdit: () => void;
}) {
  const { state, script } = useGame();
  return (
    <FabledLoricRow
      script={script}
      playerCount={playerCount}
      chosen={state.storytellerCharacters}
      onEdit={onEdit}
    />
  );
}
