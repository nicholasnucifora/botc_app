import { useState } from 'react';
import { getCharacter } from '../data/characters';
import { alignmentOf, seatedPlayers } from '../engine/selectors/players';
import { savantIdeas, savantRule } from '../engine/day/savant';
import { duchessGroup, changeVolunteers } from '../engine/characters/storyteller/duchess';
import { apply } from '../engine/testing/builders';
import { isRealUser } from '../ui/screens/day/dayAbilities';
import { ChoiceCircle } from './ChoiceCircle';
import { Tokens, type Table, type RecordEvents } from './DayActions';
import { Face, Art } from './People';

type Props = { table: Table; record: RecordEvents };
export function Duchess({ table: { state, day }, record }: Props) {
  const [group, set] = useState(() => ({
    ...changeVolunteers(state),
    falseInfoId: state.duchess?.falseInfoId ?? null,
  }));
  const next = apply(state, group);
  const { visitorIds, status, ready, falseInfoId } = duchessGroup(next, day);
  const players = seatedPlayers(state);
  return (
    <>
      <p>{status}</p>
      <ChoiceCircle
        players={players}
        picked={visitorIds}
        choose={(id) => set(changeVolunteers(next, id))}
      >
        <b>{visitorIds.length} visitors</b>
      </ChoiceCircle>
      {ready && (
        <>
          <p>Privately choose who gets the wrong number.</p>
          <ChoiceCircle
            players={players}
            picked={falseInfoId ? [falseInfoId] : []}
            allowed={(id) => visitorIds.includes(id)}
            choose={(id) => set({ ...group, falseInfoId: id })}
          />
        </>
      )}
      <button className="primary" onClick={() => record([group])}>
        Save visitors
      </button>
    </>
  );
}

export function Visit({ table, kind, record }: Props & { kind: 'savant' | 'juggler' }) {
  const { state, day, script } = table;
  const [person, pick] = useState('');
  const [target, select] = useState('');
  const [guesses, set] = useState<{ playerId: string; characterId: string }[]>([]);
  const players = seatedPlayers(state);
  if (!person)
    return (
      <>
        <p>{kind === 'savant' ? 'Who visited?' : 'Who is juggling?'}</p>
        <ChoiceCircle
          players={players}
          choose={(id) => {
            pick(id);
            set(
              state.jugglerGuesses.find((g) => g.day === day && g.jugglerId === id)?.guesses ?? [],
            );
          }}
        />
      </>
    );
  if (kind === 'savant') return <Savant table={table} record={record} id={person} />;
  return (
    <>
      <strong>
        {state.players[person]!.name} · {guesses.length} of 5 guesses
      </strong>
      {guesses.map((g, i) => (
        <button className="guess" key={i} onClick={() => set(guesses.filter((_, j) => i !== j))}>
          <Face name={state.players[g.playerId]!.name} />
          {state.players[g.playerId]!.name}
          <Art id={g.characterId} />
          {getCharacter(g.characterId).name}
          <small>Remove</small>
        </button>
      ))}
      {target ? (
        <>
          <p>Which character for {state.players[target]!.name}?</p>
          <Tokens
            ids={script.characterIds}
            choose={(id) => {
              set([...guesses, { playerId: target, characterId: id }]);
              select('');
            }}
          />
          <button className="secondary" onClick={() => select('')}>
            Change player
          </button>
        </>
      ) : (
        <>
          {guesses.length < 5 && (
            <ChoiceCircle players={players} choose={select}>
              Pick a player
            </ChoiceCircle>
          )}
          <button
            className={guesses.length === 5 ? 'primary' : 'early-guesses'}
            disabled={!guesses.length}
            onClick={() => record([{ type: 'JugglerGuessed', jugglerId: person, guesses }])}
          >
            {guesses.length === 5
              ? 'Record all 5 guesses'
              : guesses.length
                ? 'Finish with ' + guesses.length + (guesses.length === 1 ? ' guess' : ' guesses')
                : 'Record guesses'}
          </button>
        </>
      )}
    </>
  );
}

const bluffTopics = [
  'How close two characters might be sitting to each other.',
  'How many different character types might be in a group of neighbours.',
  'Whether someone who spoke up today might be a Minion.',
  'Whether a particular ability might have worked last night.',
  'Whether two players on opposite sides might be on the same team.',
  'What the players who voted yesterday might have in common.',
];
function Bluff({ evil }: { evil: boolean }) {
  const [topic, choose] = useState<number | null>(null);
  return (
    <>
      <strong>Bluff visit</strong>
      <p>Keep the visit private. Give no game information.</p>
      {evil &&
        (topic === null ? (
          <button
            className="secondary"
            onClick={() => choose(Math.floor(Math.random() * bluffTopics.length))}
          >
            They asked for bluff ideas
          </button>
        ) : (
          <>
            <p>Suggest a topic only. Let them invent both claims.</p>
            <strong>{bluffTopics[topic]}</strong>
            <button
              className="secondary"
              onClick={() =>
                choose(
                  (topic + 1 + Math.floor(Math.random() * (bluffTopics.length - 1))) %
                    bluffTopics.length,
                )
              }
            >
              Another topic
            </button>
          </>
        ))}
    </>
  );
}
function Savant({ table: { state, day }, id, record }: Props & { id: string }) {
  const person = state.players[id]!;
  const real = isRealUser(state, 'savant', id);
  const [ideas, refresh] = useState(() => (real ? savantIdeas(state, id) : []));
  const [lines, write] = useState(['', '']);
  const rule = savantRule(state, id);
  const [truths, setTruths] = useState([rule !== 'both-false', false]);
  const previous = state.savantVisits.find((v) => v.savantId === id && v.day === day);
  if (!real) return <Bluff evil={alignmentOf(person) === 'evil'} />;
  if (previous)
    return (
      <>
        <strong>Already told {person.name} today</strong>
        {previous.statements.map((s, i) => (
          <p key={i}>
            {s.truth ? 'True' : 'False'} · {s.text}
          </p>
        ))}
      </>
    );
  const update = (index: number, text: string) =>
    write(lines.map((v, j) => (j === index ? text : v)));
  const clean = lines.map((s) => s.trim());
  return (
    <>
      <strong>Speak privately with {person.name}</strong>
      <p>
        {rule === 'both-false'
          ? 'Vortox · Both statements must be false.'
          : rule === 'any'
            ? 'Their information can be unreliable. Choose the truth of each statement.'
            : 'Say these in either order. Vary which one you say first.'}
      </p>
      {truths.map((truth, i) => (
        <div className="ideas" key={i}>
          {rule === 'any' && (
            <button
              onClick={() => {
                setTruths(truths.map((v, j) => (j === i ? !v : v)));
                update(i, '');
              }}
            >
              Switch to {truth ? 'false' : 'true'}
            </button>
          )}
          <label>
            {truth ? 'True' : 'False'}
            <textarea
              value={lines[i]}
              placeholder="Write your own or tap an idea"
              onChange={(e) => update(i, e.target.value)}
            />
          </label>
          {lines[i] ? (
            <button className="rethink" onClick={() => update(i, '')}>
              Choose another
            </button>
          ) : (
            ideas
              .filter((s) => s.truth === truth && !clean.includes(s.text))
              .slice(i && truth === truths[0] ? 2 : 0, i && truth === truths[0] ? 4 : 2)
              .map((s, k) => (
                <button key={k} onClick={() => update(i, s.text)}>
                  {s.text}
                </button>
              ))
          )}
        </div>
      ))}
      {lines.some((l) => !l) && (
        <button className="secondary" onClick={() => refresh(savantIdeas(state, id))}>
          More ideas
        </button>
      )}
      <button
        className="primary"
        disabled={clean.some((l) => !l) || clean[0] === clean[1]}
        onClick={() => record([{ type: 'SavantTold', savantId: id, statements: clean, truths }])}
      >
        Told {person.name} in person
      </button>
    </>
  );
}
