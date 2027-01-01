import { useRedesign } from '../../redesign';
import { useState } from 'react';
import { newId } from '../../../app/ids';
import {
  canLibrarianKill,
  dismissLibrarian,
  librarianDeath,
} from '../../../engine/characters/storyteller/hellsLibrarian';
import type { Consequence } from '../../../engine/model/events';
import type { LibrarianCase } from '../../../engine/model/state';
import type { NightStep } from '../../../engine/night/plan';
import { allAnswered, type Answers } from '../../../engine/resolution/decisions';
import { canRecordSilence, librarianDue } from '../../../engine/selectors/consequences';
import { DecisionList } from '../../components/DecisionList';
import { RichText } from '../../components/RichText';
import { Sheet } from '../../components/Sheet';
import { useGame } from '../../useGame';
import { ConsequenceForm, Person, ReminderTime } from './ConsequenceForm';

/** Only the Storyteller can tell whether a request for silence was ignored. */
export function LibrarianAction({ playerId, onDone }: { playerId: string; onDone: () => void }) {
  const { state } = useGame();
  const [open, setOpen] = useState(false);
  if (!canRecordSilence(state, playerId)) return null;
  return (
    <>
      <button className="list-button" onClick={() => setOpen(true)}>
        <span className="action-text">
          Broke silence<span className="action-hint">Hell’s Librarian</span>
        </span>
        <span aria-hidden="true">›</span>
      </button>
      {open && <LibrarianEditor playerId={playerId} close={() => setOpen(false)} onDone={onDone} />}
    </>
  );
}

/** Private views only. No daily prompt for the Fabled itself. */
export function LibrarianNotes({
  playerId,
  step,
  all = false,
  onDone,
}: {
  playerId?: string;
  step?: NightStep;
  all?: boolean;
  onDone?: () => void;
}) {
  const { state, dispatch } = useGame();
  const [editing, setEditing] = useState<string | null>(null);
  const entries = playerId
    ? state.librarianCases.filter((c) => c.playerId === playerId)
    : all
      ? state.librarianCases
      : librarianDue(state, step);
  const current = entries.find((c) => c.reminderId === editing);
  return (
    <>
      {entries.map((entry) => {
        const { reminderId, playerId: id, reminder } = entry;
        return (
          <section key={reminderId} className="notice warning angel-stack">
            <div>
              <strong>Hell’s Librarian</strong> · <Person id={id} /> broke silence.
            </div>
            {reminder && (
              <div>
                <ReminderTime reminder={reminder} />
                <div>{reminder.note}</div>
              </div>
            )}
            <div className="row">
              <button className="chip" onClick={() => setEditing(reminderId)}>
                {reminder ? 'Edit reminder' : 'Choose consequence'}
              </button>
              <button className="link-button" onClick={() => dispatch(dismissLibrarian(entry))}>
                {reminder ? 'Handled · Dismiss' : 'No consequence'}
              </button>
            </div>
          </section>
        );
      })}
      {current && (
        <LibrarianEditor
          entry={current}
          playerId={current.playerId}
          close={() => setEditing(null)}
          onDone={() => {
            setEditing(null);
            onDone?.();
          }}
        />
      )}
    </>
  );
}

interface EditorProps {
  playerId: string;
  entry?: LibrarianCase;
  close: () => void;
  onDone: () => void;
}

function LibrarianEditor({ playerId, entry, close, onDone }: EditorProps) {
  const { state, dispatch } = useGame();
  const modern = useRedesign();
  const [death, setDeath] = useState(false);
  const save = (reminder: Consequence | 'later') => {
    dispatch({
      type: 'LibrarianConsequenceSet',
      playerId,
      reminderId: entry?.reminderId ?? newId(),
      reminder,
    });
    onDone();
  };
  const dismiss = () => {
    dispatch(
      ...(entry ? [dismissLibrarian(entry)] : []),
      ...(entry?.reminder
        ? []
        : [{ type: 'LibrarianRuling' as const, playerId, outcome: 'no-consequence' as const }]),
    );
    onDone();
  };
  return (
    <Sheet title="Broke silence" label="Hell’s Librarian consequence" tall onClose={close}>
      <div className="row">
        <strong className="grow">
          Hell’s Librarian · <Person id={playerId} />
        </strong>
        {!modern && (
          <button className="chip" onClick={close}>
            Cancel
          </button>
        )}
      </div>
      <ConsequenceForm
        source="Hell’s Librarian"
        target={playerId}
        reminder={entry?.reminder ?? null}
        onSave={save}
      />
      <div className="row">
        {!entry && (
          <button className="grow" onClick={() => save('later')}>
            Decide later
          </button>
        )}
        <button className="grow" onClick={dismiss}>
          {entry?.reminder ? 'Handled · Dismiss' : 'No consequence'}
        </button>
      </div>
      {canLibrarianKill(state, playerId) && (
        <button className="link-button danger-text" onClick={() => setDeath(true)}>
          Review immediate death
        </button>
      )}
      {death && (
        <DeathReview
          playerId={playerId}
          entry={entry}
          close={() => setDeath(false)}
          onDone={onDone}
        />
      )}
    </Sheet>
  );
}

function DeathReview({ playerId, entry, close, onDone }: EditorProps) {
  const { state, dispatch } = useGame();
  const [answers, setAnswers] = useState<Answers>({});
  const proposal = librarianDeath(state, playerId, answers, newId, entry);
  const ready = !proposal.blocked && allAnswered(proposal.decisions, answers);
  const confirm = () => {
    if (!ready) return;
    const events = [...proposal.events];
    if (proposal.win) events.push({ type: 'GameEnded', ...proposal.win });
    if (events.length) dispatch(...events);
    onDone();
  };
  return (
    <Sheet label="Hell’s Librarian death" tall onClose={close}>
      <strong>
        Hell’s Librarian · <Person id={playerId} />
      </strong>
      {proposal.blocked && <p className="notice warning">{proposal.blocked}</p>}
      <DecisionList
        state={state}
        decisions={proposal.decisions}
        answers={answers}
        onAnswer={(id, value) => setAnswers({ ...answers, [id]: value })}
      />
      {proposal.lines.map((line, i) => (
        <p className={'notice ' + line.tone} key={i}>
          <RichText text={line.text} state={state} />
        </p>
      ))}
      {ready && proposal.win && (
        <p className="notice warning">
          This ends the game.{' '}
          <strong>{proposal.win.winner === 'good' ? 'Good' : 'Evil'} wins.</strong>{' '}
          <RichText text={proposal.win.reason} state={state} />
        </p>
      )}
      <div className="row">
        <button className="grow" onClick={close}>
          Back
        </button>
        <button className="grow primary" onClick={confirm} disabled={!ready}>
          {proposal.win
            ? 'Confirm · ' + proposal.win.winner + ' wins'
            : proposal.events.length || !ready
              ? 'Confirm outcome'
              : 'OK'}
        </button>
      </div>
    </Sheet>
  );
}
