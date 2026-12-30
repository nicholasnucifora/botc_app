import { HoldButton } from '../ui/components/HoldButton';
import { Drape, Icon } from './Art';
import { Face, Art } from './People';
import { type nightReading, type Speaker } from './situations';

type Reading = ReturnType<typeof nightReading>;
import type { FortuneChoice, Pass } from './situations';
import { freshChoice } from './situations';
export function PickTwo({
  players,
  pair,
  change,
  done,
}: {
  players: Reading['circle'];
  pair: string[];
  change: (ids: string[]) => void;
  done: () => void;
}) {
  return (
    <div className="finn-picker">
      <h1>Choose two players</h1>
      <div className="pick-circle">
        {players.map(({ id, name, alive }, i) => {
          const angle = Math.PI + (2 * Math.PI * (i + 0.5)) / players.length;
          const selected = pair.includes(id);
          return (
            <button
              key={id}
              aria-pressed={selected}
              aria-label={name}
              style={{
                left: 50 + 42 * Math.sin(angle) + '%',
                top: 50 - 42 * Math.cos(angle) + '%',
              }}
              onClick={() => change(selected ? pair.filter((v) => v !== id) : [...pair, id])}
              disabled={pair.length === 2 && !selected}
            >
              <span>
                <Face name={name} />
                {!alive && <Drape />}
                {selected && (
                  <i>
                    <Icon name="check" size={12} />
                  </i>
                )}
              </span>
              {name}
            </button>
          );
        })}
        <div aria-live="polite">
          <small>{pair.length} of 2</small>
          {pair.map((id) => (
            <b key={id}>{players.find((p) => p.id === id)?.name}</b>
          ))}
        </div>
      </div>
      <button className="primary" disabled={pair.length !== 2} onClick={done}>
        Confirm choices
      </button>
    </div>
  );
}
export function PassBack({ finish }: { finish: () => void }) {
  return (
    <>
      <h2>Hand back to the Storyteller</h2>
      <HoldButton label="Return to Storyteller" onComplete={finish} />
    </>
  );
}
export function SpeakerChoice({
  hosts,
  speaker,
  speak,
  name,
  instruction,
}: {
  hosts: NonNullable<Reading['hosts']>;
  speaker: Speaker;
  speak: (s: Speaker) => void;
  name: string;
  instruction: Reading['instruction'];
}) {
  return (
    <div className="situation-note">
      <strong>
        <Art id="knaves" /> Knaves · Who did {name} choose?
      </strong>
      <p>
        For each clue the player picks a Storyteller. One normally tells the truth, the other lies.
      </p>
      <div className="speaker">
        {(['first', 'second'] as const).map((id) => (
          <button key={id} aria-pressed={speaker === id} onClick={() => speak(id)}>
            <Face name={hosts[id].name} />
            {hosts[id].name}
          </button>
        ))}
      </div>
      {instruction && (
        <p>
          {instruction.person.name} · {instruction.note}
        </p>
      )}
    </div>
  );
}

export function Fortune({
  reading,
  choice,
  change,
  pass,
}: {
  reading: Reading;
  choice: FortuneChoice;
  change: (v: FortuneChoice) => void;
  pass: (stage: Pass) => void;
}) {
  const { hosts, check, finnInstruction } = reading;
  if (!check?.yesNo)
    return (
      <button className="primary" onClick={() => pass('choose')}>
        Hand to Finn
      </button>
    );
  const { truth, avoid = [], options, note } = check.yesNo;
  const selected = choice.answer ?? truth;
  const allowed = selected !== null && !avoid.includes(selected) && (!hosts || !!finnInstruction);
  const label = (b: boolean) => (b ? 'Yes' : 'No');
  return (
    <>
      <div className="situation-note">
        <strong>Finn’s choices</strong>
        <p>{check.summary}</p>
        <button
          className="repeat-picks"
          onClick={() => {
            change(freshChoice);
            pass('choose');
          }}
        >
          Choose again
        </button>
      </div>
      {hosts && (
        <SpeakerChoice
          name="Finn"
          hosts={hosts}
          speaker={choice.speaker}
          speak={(speaker) => change({ ...choice, speaker, answer: null })}
          instruction={finnInstruction}
        />
      )}
      {(!hosts || finnInstruction) && (
        <>
          {options.map((o) => (
            <p key={o.reason}>
              {label(o.value)} · {o.reason}
            </p>
          ))}
          {note && <p>{note}</p>}
          <div className="numbers binary">
            {[true, false].map((v) => (
              <button
                key={String(v)}
                aria-pressed={selected === v}
                disabled={avoid.includes(v)}
                className={
                  truth !== null && truth !== v && !options.some((o) => o.value === v)
                    ? 'alternative'
                    : undefined
                }
                onClick={() => change({ ...choice, answer: v })}
              >
                {label(v)}
              </button>
            ))}
          </div>
          {truth !== null && truth !== selected && !options.some((o) => o.value === selected) && (
            <p className="override">Manual override. The usual answer is {label(truth)}.</p>
          )}
          <button
            className="primary"
            disabled={!allowed}
            onClick={() => pass(selected ? 'yes' : 'no')}
          >
            {allowed ? 'Show Finn ' + label(selected!) : 'Choose an answer'}
          </button>
        </>
      )}
    </>
  );
}
