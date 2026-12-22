import { useState } from 'react';
import type { Consequence } from '../../../engine/model/events';
import { who } from '../../../engine/day/note';
import { characterOf } from '../../../engine/selectors/players';
import { NoteParts } from '../../components/NoteParts';
import { useGame } from '../../useGame';

type Timing = Consequence['when'];
const timings: Record<Timing, string> = {
  now: 'Now',
  night: 'Next night',
  day: 'Next day',
  nominations: 'Nominations',
};

export function Person({ id }: { id: string }) {
  const { state } = useGame();
  return <NoteParts state={state} roleIcons={false} parts={[who(id)]} />;
}

export function ReminderTime({ reminder }: { reminder: Consequence & { due: number } }) {
  return (
    <span className="muted">
      {reminder.when === 'night'
        ? 'Night ' + reminder.due
        : reminder.when === 'day'
          ? 'Day ' + reminder.due
          : reminder.when === 'nominations'
            ? 'Nominations · Day ' + reminder.due
            : 'Until dismissed'}
    </span>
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

const librarianIdeas: Idea[] = [
  ['Quiet minute', 'Ask them to stay quiet for one minute.', 'now'],
  ['Skip one vote', 'They sit out the next vote.', 'nominations'],
];

export function ConsequenceForm({
  target,
  reminder,
  source,
  onSave,
}: {
  target: string;
  reminder: Consequence | null;
  source: 'Angel' | 'Hell’s Librarian';
  onSave: (value: Consequence) => void;
}) {
  const { state } = useGame();
  const [text, setText] = useState(reminder?.note ?? '');
  const [when, setWhen] = useState<Timing | null>(reminder?.when ?? null);
  const [attackIdea, setAttackIdea] = useState(reminder?.attack ?? false);
  const player = state.players[target];
  const demon = player?.alive && characterOf(player)?.team === 'demon';
  const attack = demon && attackIdea && (when === 'night' || when === 'now');

  const suggestions = source === 'Angel' ? ideas : [...librarianIdeas, ...ideas];
  const options = demon ? [...demonIdeas, ...suggestions] : suggestions;
  const save = () => {
    if (text.trim() && when) onSave({ note: text.trim(), when, ...(attack && { attack: true }) });
  };
  return (
    <>
      <div>
        {source === 'Angel'
          ? 'Keep it light. Write your own idea or adapt one of these.'
          : 'A warning can be enough. Pick a light consequence or write your own.'}
      </div>
      <div className="angel-options">
        {options.map(([label, idea, timing]) => (
          <button
            className="chip"
            key={label}
            aria-pressed={text === idea}
            onClick={() => {
              setText(idea);
              setWhen(
                source === 'Hell’s Librarian' && timing === 'night' && state.phase.kind === 'night'
                  ? 'now'
                  : timing,
              );
              setAttackIdea(demonIdeas.some(([name]) => name === label));
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <textarea
        className="text-input"
        aria-label={source + ' reminder'}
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
      <div className="angel-options consequence-timing">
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
          ? 'After the Demon chooses, decide whether to stop, redirect or allow the attack.'
          : 'You apply the consequence yourself. Dismiss this reminder when done.'}{' '}
        Saved consequences appear in Game review.
      </div>
      <button className="primary" disabled={!text.trim() || !when} onClick={save}>
        Save reminder
      </button>
    </>
  );
}
