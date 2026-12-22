import { useState } from 'react';
import { getCharacter } from '../../../data/characters';
import type { Script } from '../../../data/scripts';
import { stormChoices } from '../../../engine/characters/storyteller/stormCatcher';
import { CharacterGrid } from '../../components/CharacterGrid';
import { CharacterToken } from '../../components/CharacterToken';
import { Sheet } from '../../components/Sheet';
import { useGame } from '../../useGame';

export function StormChoice({
  script,
  chosen,
  onPick,
  legacy = false,
}: {
  script: Script;
  chosen: string | null;
  onPick: (id: string) => void;
  legacy?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const def = chosen ? getCharacter(chosen) : null;
  return (
    <div className="storm-choice">
      <div className="row">
        {def && <CharacterToken character={def} size={44} />}
        <div className="grow">
          <strong>{def ? `Storm Catcher favours the ${def.name}` : 'Storm Catcher'}</strong>
        </div>
        {def && (
          <button
            className="chip"
            aria-label="Change Storm Catcher character"
            onClick={() => setOpen(true)}
          >
            Change
          </button>
        )}
      </div>
      <small className="muted">
        {legacy
          ? 'Record the character you announced at the start.'
          : def
            ? 'Announce the character. Keep whether anyone drew it secret.'
            : 'Name any good character on this sheet, even one outside the bag.'}
      </small>
      {!def && <button onClick={() => setOpen(true)}>Name a good character</button>}
      {open && (
        <Sheet tall label="Storm Catcher" onClose={() => setOpen(false)}>
          <div className="row">
            <h2 className="grow">Storm Catcher</h2>
            <button className="chip" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
          <div>
            {legacy ? 'Which character did you announce?' : 'Which character will you announce?'}
          </div>
          <small className="muted">
            This choice leaves the bag unchanged. Evil learns who has this character or that it’s
            absent.
          </small>
          <CharacterGrid
            compact
            choices={stormChoices(script).map((id) => ({
              character: getCharacter(id),
              selected: id === chosen,
            }))}
            onPick={(c) => {
              onPick(c.id);
              setOpen(false);
            }}
          />
        </Sheet>
      )}
    </div>
  );
}

/** Recover games started before there was a choice in setup. */
export function MissingStormChoice() {
  const { state, script, dispatch } = useGame();
  if (!state.storytellerCharacters.includes('stormcatcher') || state.stormCatcher) return null;
  return (
    <section className="card">
      <StormChoice
        legacy
        script={script}
        chosen={null}
        onPick={(characterId) => dispatch({ type: 'StormCatcherNamed', characterId })}
      />
    </section>
  );
}
