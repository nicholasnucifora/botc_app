import { useState } from 'react';
import { who } from '../../../engine/day/note';
import { hasLeft } from '../../../engine/day/nominations';
import type { AngelReminder } from '../../../engine/model/events';
import { angelCases, angelDue, type AngelCase } from '../../../engine/selectors/angel';
import { characterOf } from '../../../engine/selectors/players';
import { samePhase } from '../../../engine/selectors/life';
import type { NightStep } from '../../../engine/night/plan';
import { GrimoireView } from '../../components/GrimoireView';
import { NoteParts } from '../../components/NoteParts';
import { Sheet } from '../../components/Sheet';
import { useGame } from '../../useGame';

type Timing = AngelReminder['when'];
const timings: Record<Timing, string> = {
  now: 'From now',
  night: 'Next night',
  day: 'Next day',
  nominations: 'Nominations',
};

function Person({ id }: { id: string }) {
  const { state } = useGame();
  return <NoteParts state={state} roleIcons={false} parts={[who(id)]} />;
}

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
  const due =
    reminder &&
    (reminder.when === 'night'
      ? 'Night ' + reminder.due
      : reminder.when === 'day'
        ? 'Day ' + reminder.due
        : reminder.when === 'nominations'
          ? 'Nominations · Day ' + reminder.due
          : 'Until dismissed');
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
            <span className="muted">{due}</span>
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

type Idea = [label: string, text: string, when: Timing];
const ideas: Idea[] = [
  ['No vote', 'Ignore their vote for one day.', 'nominations'],
  ['No nominations', 'They cannot nominate for one day.', 'nominations'],
  ['No ability', 'Their ability fails for one night.', 'night'],
  ['Unreliable info', 'Treat them as poisoned for one night.', 'night'],
  ['Reverse vote', 'Count their next vote as minus one.', 'nominations'],
  ['One syllable', 'Ask them to use only one-syllable words for one day.', 'day'],
];
const demonIdeas: Idea[] = [
  ['Miss an attack', 'Skip their next attack.', 'night'],
  ['Redirect an attack', 'Redirect one attack to a Minion of your choice.', 'night'],
];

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
  const [text, setText] = useState(reminder?.note ?? '');
  const [when, setWhen] = useState<Timing | null>(reminder?.when ?? null);
  const [attackIdea, setAttackIdea] = useState(reminder?.attack ?? false);
  const player = target && state.players[target];
  const demon = player && characterOf(player)?.team === 'demon';
  const attack = !!demon && attackIdea && (when === 'night' || when === 'now');
  const options = demon ? [...demonIdeas, ...ideas] : ideas;
  const save = () => {
    if (!target || !text.trim() || !when) return;
    dispatch({
      type: 'AngelConsequenceSet',
      deathIndex,
      reminder: { playerId: target, when, note: text.trim(), ...(attack && { attack: true }) },
    });
    close();
  };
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
          <div>Keep it light. Write your own idea or adapt one of these.</div>
          <div className="angel-options">
            {options.map(([label, idea, timing]) => (
              <button
                className="chip"
                key={label}
                aria-pressed={text === idea}
                onClick={() => {
                  setText(idea);
                  setWhen(timing);
                  setAttackIdea(demonIdeas.some(([name]) => name === label));
                }}
              >
                {label}
              </button>
            ))}
          </div>
          <textarea
            className="text-input"
            aria-label="Angel reminder"
            placeholder="Your own consequence…"
            rows={2}
            maxLength={500}
            value={text}
            onChange={(e) => {
              setAttackIdea(false);
              setText(e.target.value);
            }}
          />
          <strong>When should I remind you?</strong>
          <div className="angel-options">
            {Object.entries(timings).map(([k, label]) => (
              <button
                className="chip"
                key={k}
                aria-pressed={when === k}
                onClick={() => setWhen(k as Timing)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="muted angel-help">
            {attack
              ? 'After the Demon chooses, you can stop or redirect the attack, or let it go ahead.'
              : 'You run the consequence. This note won’t change a vote, ability or death. Dismiss it once you’ve acted.'}
          </div>
          <button className="primary" disabled={!text.trim() || !when} onClick={save}>
            Save reminder
          </button>
          <button className="link-button" onClick={dismiss}>
            Handled · Dismiss
          </button>
        </>
      )}
    </Sheet>
  );
}
