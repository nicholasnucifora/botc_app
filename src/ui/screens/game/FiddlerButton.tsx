import { useState } from 'react';
import {
  canCallFiddler,
  fiddlerAvailable,
  fiddlerDemons,
} from '../../../engine/characters/storyteller/fiddler';
import { fiddlerAnnouncement } from '../../../engine/setup/announcements';
import { GrimoireView } from '../../components/GrimoireView';
import { HoldButton } from '../../components/HoldButton';
import { Person } from './ConsequenceForm';
import { Sheet } from '../../components/Sheet';
import { useGame } from '../../useGame';

/** Private controls only. Announcing a deadline and actually stopping play are separate. */
export function FiddlerButton({
  demonId,
  allowAdd = false,
  compact = false,
}: {
  demonId?: string;
  allowAdd?: boolean;
  compact?: boolean;
}) {
  const { state, dispatch } = useGame();
  const [open, setOpen] = useState(false);
  const [choice, setChoice] = useState<string | null>(null);
  const enabled = fiddlerAvailable(state);
  if (!enabled && !allowAdd) return null;
  const demons = fiddlerDemons(state);
  if (demonId && !demons.some((p) => p.id === demonId)) return null;
  const target = demonId ?? (demons.length === 1 ? demons[0]!.id : choice);
  const cancel = () => {
    setOpen(false);
    setChoice(null);
  };
  return (
    <>
      <button
        className={compact || !enabled ? 'link-button' : undefined}
        onClick={() => setOpen(true)}
      >
        {enabled ? 'Fiddler contest' : 'Need to end early? Add the Fiddler'}
      </button>
      {open && (
        <Sheet label="Fiddler contest" tall onClose={cancel}>
          <div className="row">
            <strong className="grow">
              {enabled ? 'Fiddler · Final contest' : 'Read aloud · Fiddler'}
            </strong>
            <button className="chip" onClick={cancel}>
              Cancel
            </button>
          </div>
          {!enabled ? (
            <>
              <div>{fiddlerAnnouncement.words}</div>
              <div className="muted">
                {fiddlerAnnouncement.prompt} Keep playing until you call the contest.
              </div>
              <button
                onClick={() => {
                  dispatch({ type: 'StorytellerCharacterAdded', characterId: 'fiddler' });
                  cancel();
                }}
              >
                Add the Fiddler
              </button>
            </>
          ) : (
            <>
              <p className="notice warning">
                Only call this if the game needs to end now. All abilities stop and the vote decides
                the winner.
              </p>
              {demons.length > 1 && !demonId && (
                <>
                  <strong>Which Demon will choose?</strong>
                  <GrimoireView
                    state={state}
                    bluffs="none"
                    onPlayerTap={setChoice}
                    seat={(p) => ({
                      highlight: target === p.id,
                      disabled: !demons.some((d) => d.id === p.id),
                    })}
                  />
                </>
              )}
              {!demons.length && <div>There’s no Demon at the table to choose an opponent.</div>}
              {target &&
                (canCallFiddler(state, target) ? (
                  <>
                    <div>
                      Announce the contest. Ask everyone to close their eyes. Wake only{' '}
                      <Person id={target} />.
                    </div>
                    <div>Ask them to point or tap someone on the other team, living or dead.</div>
                    <div className="muted">
                      After the choice, put the Demon back to sleep. Only announce the two names.
                    </div>
                    <HoldButton
                      className="go"
                      label="Hold to call the Fiddler"
                      onComplete={() => dispatch({ type: 'FiddlerStarted', demonId: target })}
                    />
                  </>
                ) : (
                  <div>There’s no opponent on the other team at the table.</div>
                ))}
            </>
          )}
        </Sheet>
      )}
    </>
  );
}
