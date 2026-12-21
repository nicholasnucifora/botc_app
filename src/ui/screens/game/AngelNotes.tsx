import { useState } from 'react';
import { ConsequenceForm, Person, ReminderTime } from './ConsequenceForm';
import { hasLeft } from '../../../engine/day/nominations';
import { angelCases, angelDue, type AngelCase } from '../../../engine/selectors/angel';
import { samePhase } from '../../../engine/selectors/life';
import type { NightStep } from '../../../engine/night/plan';
import { GrimoireView } from '../../components/GrimoireView';
import { Sheet } from '../../components/Sheet';
import { useGame } from '../../useGame';

/** Only mount on Storyteller screens. Never add these to a Spy's grimoire or the public circle. */
export function AngelNotes({
  step,
  playerId,
  all = false,
  autoOpen = false,
}: {
  step?: NightStep;
  playerId?: string;
  all?: boolean;
  autoOpen?: boolean;
}) {
  const { state } = useGame();
  const entries = playerId
    ? angelCases(state).filter((c) => c.reminder?.playerId === playerId)
    : all
      ? angelCases(state)
      : angelDue(state, step);
  return (
    <>
      {entries.map((entry) => (
        <AngelCard
          key={entry.deathIndex + '-' + entry.victimId}
          entry={entry}
          autoOpen={
            autoOpen &&
            !entry.reminder &&
            entry.deathIndex === state.deaths.length - 1 &&
            samePhase(state.phase, state.deaths[entry.deathIndex]!.phase)
          }
        />
      ))}
    </>
  );
}

function AngelCard({ entry, autoOpen }: { entry: AngelCase; autoOpen: boolean }) {
  const { dispatch } = useGame();
  const [editing, setEditing] = useState(autoOpen);
  const { victimId, deathIndex, reminder } = entry;
  const dismiss = () => dispatch({ type: 'AngelConsequenceSet', deathIndex, reminder: null });
  return (
    <>
      <section className="notice warning angel-stack">
        <div>
          <strong>Angel</strong> · <Person id={victimId} />{' '}
          {entry.cause === 'execution' ? 'was executed' : 'died'}
          {reminder ? '' : ' under protection'}.
        </div>
        {reminder && (
          <div>
            <ReminderTime reminder={reminder} />
            <div>
              <Person id={reminder.playerId} /> · {reminder.note}
            </div>
          </div>
        )}
        <div className="row">
          <button className="chip" onClick={() => setEditing(true)}>
            {reminder ? 'Edit reminder' : 'Choose consequence'}
          </button>
          <button className="link-button" onClick={dismiss}>
            {reminder ? 'Handled · Dismiss' : 'No reminder'}
          </button>
        </div>
      </section>
      {editing && <AngelEditor entry={entry} close={() => setEditing(false)} dismiss={dismiss} />}
    </>
  );
}

function AngelEditor({
  entry,
  close,
  dismiss,
}: {
  entry: AngelCase;
  close: () => void;
  dismiss: () => void;
}) {
  const { state, dispatch } = useGame();
  const { reminder, cause, deathIndex, victimId } = entry;
  const [target, setTarget] = useState<string | null>(reminder?.playerId ?? null);
  return (
    <Sheet label="Angel consequence" tall onClose={close}>
      <div className="row">
        <strong className="grow">
          Angel · <Person id={victimId} /> died
        </strong>
        <button className="chip" onClick={close}>
          {reminder ? 'Cancel' : 'Decide later'}
        </button>
      </div>
      {!target ? (
        <>
          <strong>Who was most responsible?</strong>
          <span className="muted">
            {cause === 'execution'
              ? 'Consider the nominator or whoever led the push.'
              : cause === 'demon'
                ? 'Consider the Demon or whoever steered the attack.'
                : 'Consider whose choice caused the death.'}{' '}
            Choose one person if a consequence feels fair.
          </span>
          <GrimoireView
            state={state}
            bluffs="none"
            onPlayerTap={setTarget}
            seat={(p) => ({ disabled: hasLeft(state, p.id) })}
          />
          <button onClick={dismiss}>Already handled or no consequence</button>
        </>
      ) : (
        <>
          <div className="row">
            <div className="grow">
              For <Person id={target} />
            </div>
            <button className="link-button" onClick={() => setTarget(null)}>
              Change player
            </button>
          </div>
          <ConsequenceForm
            source="Angel"
            target={target}
            reminder={reminder}
            onSave={(value) => {
              dispatch({
                type: 'AngelConsequenceSet',
                deathIndex,
                reminder: { playerId: target, ...value },
              });
              close();
            }}
          />
          <button className="link-button" onClick={dismiss}>
            Handled · Dismiss
          </button>
        </>
      )}
    </Sheet>
  );
}
