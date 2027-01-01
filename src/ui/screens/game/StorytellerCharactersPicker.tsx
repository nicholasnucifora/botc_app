import { StormChoice } from './StormCatcher';
import { repeated } from '../../../engine/setup/pope';
import { requiredExtras } from '../../../engine/setup/bootlegger';
import { effectiveBag } from '../../../engine/setup/bag';
import { useState, type ReactNode } from 'react';
import { liveChanges } from '../../../engine/setup/announcements';
import { LiveAnnouncements } from './LiveAnnouncements';
import { getCharacter } from '../../../data/characters';
import type { Script } from '../../../data/scripts';
import { manualExtras, publicJinxes, scriptExtras } from '../../../engine/setup/jinxes';
import { CharacterToken } from '../../components/CharacterToken';
import { JinxList } from '../../components/JinxList';
import type { CharacterId } from '../../../engine/model/types';
import type { GameState } from '../../../engine/model/state';
import {
  canEndExtra,
  setupExtrasInPlay,
  storytellerGroups,
} from '../../../engine/setup/storytellerChoices';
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
  live,
  bootleggerInUse = false,
  bagIds,
  editBootlegger,
  onToggle,
  onCancel,
  onClose,
}: {
  script: Script;
  chosen: readonly CharacterId[];
  /** Shown on the chosen ones, e.g. "In play". */
  chosenNote: string;
  live?: GameState;
  bootleggerInUse?: boolean;
  bagIds: readonly string[];
  editBootlegger?: () => void;
  onToggle: (id: CharacterId) => void;
  onClose: () => void;
  onCancel?: (() => void) | undefined;
}) {
  const [hadBootlegger] = useState(chosen.includes('bootlegger'));
  const pairs = publicJinxes(script);
  const current = live ? manualExtras(live.storytellerCharacters) : [];
  const fromSetup = live ? setupExtrasInPlay(live) : [];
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
      {...(live && { inPlay: current })}
      onCancel={onCancel}
      chosen={chosen}
      chosenNote={chosenNote}
      locked={(id) => {
        if (live)
          return current.includes(id) && !canEndExtra(live, id)
            ? 'The final day has already been declared.'
            : null;
        if (id === 'pope' && bagIds.some((c) => repeated(bagIds, c)))
          return 'Use − above to remove the extra copies first.';
        if (id === 'bootlegger' && bootleggerInUse)
          return 'Remove extra characters from the bag, bluffs, Drunk’s token and Storm Catcher choice first.';
        return null;
      }}
      onToggle={(c) => onToggle(c.id)}
      onClose={() => {
        onClose();
        if (!hadBootlegger && chosen.includes('bootlegger')) editBootlegger?.();
      }}
    >
      {live && fromSetup.length > 0 && (
        <details className="extra-existing">
          <summary>In play from setup · {fromSetup.length}</summary>
          {fromSetup.map((id) => {
            const character = getCharacter(id);
            const active = chosen.includes(id);
            return (
              <div key={id} className="opening-announcement">
                <div className="row">
                  <CharacterToken character={character} size={32} tight />
                  <strong className="grow">{character.name}</strong>
                  {canEndExtra(live, id) && (
                    <button type="button" className="chip" onClick={() => onToggle(id)}>
                      {active ? 'Remove' : 'Keep'}
                    </button>
                  )}
                </div>
                <div className="extra-hint">
                  {active ? character.ability : 'Removing when announced.'}
                </div>
              </div>
            );
          })}
        </details>
      )}
    </CharactersPicker>
  );
}

/** The Fabled and Loric chosen, small, with a button to change them. */
export function FabledLoricRow({
  picker,
  script,
  chosen,
  stormCatcher,
  onStorm,
  playerCount,
  onEdit,
}: {
  script: Script;
  chosen: readonly CharacterId[];
  picker?: ReactNode;
  stormCatcher: string | null;
  onStorm: (id: string) => void;
  playerCount: number;
  onEdit: () => void;
}) {
  const ivory = chosen.includes('spiritofivory') && ivoryBagNote(playerCount);
  return (
    <ChosenCharacters
      picker={picker}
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
  onClose: (showDayNotes?: boolean) => void;
  editBootlegger?: () => void;
}) {
  const { state, script, dispatch } = useGame();
  const inPlay = state.storytellerCharacters;
  const bag = effectiveBag(state);
  const live = state.phase.kind !== 'setup';
  const [draft, setDraft] = useState(() => manualExtras(inPlay));
  const [review, setReview] = useState(false);
  const changes = liveChanges(state, draft);
  if (review && changes.length)
    return <LiveAnnouncements changes={changes} onBack={() => setReview(false)} onDone={onClose} />;
  return (
    <FabledLoricPicker
      script={script}
      chosen={live ? draft : inPlay}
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
      {...(live && { live: state })}
      chosenNote="In play"
      onCancel={() => onClose()}
      onToggle={(id) => {
        if (live) {
          setDraft((ids) => (ids.includes(id) ? ids.filter((c) => c !== id) : [...ids, id]));
          return;
        }
        dispatch(
          inPlay.includes(id)
            ? { type: 'StorytellerCharacterRemoved', characterId: id }
            : { type: 'StorytellerCharacterAdded', characterId: id },
        );
      }}
      onClose={() => {
        if (changes.length) setReview(true);
        else onClose();
      }}
    />
  );
}

/** This game's Fabled and Loric, small, with a button to change them. */
export function StorytellerCharactersRow({
  picker,
  playerCount,
  onEdit,
}: {
  picker?: ReactNode;
  playerCount: number;
  onEdit: () => void;
}) {
  const { state, script, dispatch } = useGame();
  return (
    <FabledLoricRow
      picker={picker}
      stormCatcher={state.stormCatcher}
      onStorm={(characterId) => dispatch({ type: 'StormCatcherNamed', characterId })}
      script={script}
      playerCount={playerCount}
      chosen={state.storytellerCharacters}
      onEdit={onEdit}
    />
  );
}
