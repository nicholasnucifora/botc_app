import { StormChoice } from './StormCatcher';
import { repeated } from '../../../engine/setup/pope';
import { requiredExtras } from '../../../engine/setup/bootlegger';
import { effectiveBag } from '../../../engine/setup/bag';
import { useState } from 'react';
import { fiddlerAnnouncement } from '../../../engine/setup/announcements';
import { Sheet } from '../../components/Sheet';
import { getCharacter } from '../../../data/characters';
import type { Script } from '../../../data/scripts';
import { publicJinxes, scriptExtras } from '../../../engine/setup/jinxes';
import { CharacterToken } from '../../components/CharacterToken';
import { JinxList } from '../../components/JinxList';
import type { CharacterId } from '../../../engine/model/types';
import { canAddExtra, storytellerGroups } from '../../../engine/setup/storytellerChoices';
import { ivoryBagNote } from '../../../engine/characters/storyteller/spiritOfIvory';
import { CharactersPicker, ChosenCharacters } from '../../components/CharactersPicker';
import { useGame } from '../../useGame';

/**
 * Choosing Fabled and Loric: Storyteller characters that change the rules for everyone. For a
 * game, or for a bag being prepared.
 */
export function FabledLoricPicker({
  script,
  chosen,
  chosenNote,
  live = false,
  canAdd,
  bootleggerInUse = false,
  bagIds,
  editBootlegger,
  onToggle,
  onClose,
}: {
  script: Script;
  chosen: readonly CharacterId[];
  /** Shown on the chosen ones, e.g. "In play". */
  chosenNote: string;
  live?: boolean;
  canAdd?: (id: string) => boolean;
  bootleggerInUse?: boolean;
  bagIds: readonly string[];
  editBootlegger?: () => void;
  onToggle: (id: CharacterId) => void;
  onClose: () => void;
}) {
  const [hadBootlegger] = useState(chosen.includes('bootlegger'));
  const pairs = publicJinxes(script);
  return (
    <CharactersPicker
      title="Fabled & Loric"
      hasJinxes={pairs.length > 0}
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
      groups={storytellerGroups(live)}
      live={live}
      {...(canAdd && { canAdd })}
      chosen={chosen}
      chosenNote={chosenNote}
      locked={(id) =>
        id === 'tor' && live
          ? 'Identities stay hidden until death for this game.'
          : id === 'stormcatcher' && live
            ? 'The character was announced before night one.'
            : id === 'pope' && live
              ? 'Duplicates are decided before the game.'
              : id === 'pope' && bagIds.some((c) => repeated(bagIds, c))
                ? 'Use − above to remove the extra copies first.'
                : id === 'knaves' && live
                  ? 'Both Storytellers are chosen before the game.'
                  : id === 'hindu' && live
                    ? 'Hindu applies to the first four deaths from the start of the game.'
                    : id !== 'bootlegger'
                      ? null
                      : live
                        ? 'The public sheet and house rules are fixed for this game.'
                        : bootleggerInUse
                          ? 'Remove extra characters from the bag, bluffs, Drunk’s token and Storm Catcher choice first.'
                          : null
      }
      onToggle={(c) => onToggle(c.id)}
      onClose={() => {
        onClose();
        if (!hadBootlegger && chosen.includes('bootlegger')) editBootlegger?.();
      }}
    />
  );
}

/** The Fabled and Loric chosen, small, with a button to change them. */
export function FabledLoricRow({
  script,
  chosen,
  stormCatcher,
  onStorm,
  playerCount,
  onEdit,
}: {
  script: Script;
  chosen: readonly CharacterId[];
  stormCatcher: string | null;
  onStorm: (id: string) => void;
  playerCount: number;
  onEdit: () => void;
}) {
  const ivory = chosen.includes('spiritofivory') && ivoryBagNote(playerCount);
  return (
    <ChosenCharacters
      title="Fabled & Loric"
      hint="Browse by purpose, from helping newcomers to speeding up play."
      chosen={scriptExtras(script, chosen).map(getCharacter)}
      onEdit={onEdit}
    >
      {chosen.includes('stormcatcher') && (
        <StormChoice script={script} chosen={stormCatcher} onPick={onStorm} />
      )}
      {chosen.includes('pope') && (
        <div>
          <strong>Pope</strong> · Select a Townsfolk or Outsider above, then tap <strong>+</strong>{' '}
          to add a copy. Each extra copy replaces a Townsfolk.
          <div>
            <button
              className="link-button"
              onClick={() =>
                document.getElementById('pope-characters')?.scrollIntoView({ block: 'start' })
              }
            >
              Back to characters ↑
            </button>
          </div>
        </div>
      )}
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
export function StorytellerCharactersPicker({
  onClose,
  editBootlegger,
}: {
  onClose: () => void;
  editBootlegger?: () => void;
}) {
  const { state, script, dispatch } = useGame();
  const inPlay = state.storytellerCharacters;
  const bag = effectiveBag(state);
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
      bagIds={bag.characterIds}
      {...(editBootlegger && { editBootlegger })}
      bootleggerInUse={
        requiredExtras(
          state.bootlegger,
          bag.characterIds,
          bag.drunkBelieves,
          state.bluffs,
          state.stormCatcher,
        ).length > 0
      }
      live={state.phase.kind !== 'setup'}
      canAdd={(id) => canAddExtra(state, id)}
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
  const { state, script, dispatch } = useGame();
  return (
    <FabledLoricRow
      stormCatcher={state.stormCatcher}
      onStorm={(characterId) => dispatch({ type: 'StormCatcherNamed', characterId })}
      script={script}
      playerCount={playerCount}
      chosen={state.storytellerCharacters}
      onEdit={onEdit}
    />
  );
}
