import { useState } from 'react';
import { getCharacter } from '../data/characters';
import { seatedPlayers } from '../engine/selectors/players';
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
            className="primary"
            disabled={!guesses.length}
            onClick={() => record([{ type: 'JugglerGuessed', jugglerId: person, guesses }])}
          >
            Record guesses
          </button>
        </>
      )}
    </>
  );
}
function Savant({ table: { state, day }, id, record }: Props & { id: string }) {
  const [ideas, refresh] = useState(() => savantIdeas(state, id));
  const [lines, write] = useState(['', '']);
  const [first, reverse] = useState(true);
  const previous = state.savantVisits.find((v) => v.savantId === id && v.day === day);
  if (!isRealUser(state, 'savant', id))
    return <p>This is a bluff. Keep the visit private and give no information.</p>;
  if (previous)
    return (
      <>
        {previous.statements.map((s, i) => (
          <p key={i}>
            {s.truth ? 'True' : 'False'} · {s.text}
          </p>
        ))}
      </>
    );
  const rule = savantRule(state, id);
  const truths = rule === 'both-false' ? [false, false] : [first, !first];
  return (
    <>
      <strong>{state.players[id]!.name} · Give both statements privately</strong>
      {truths.map((truth, i) => (
        <div className="ideas" key={i}>
          <label>
            {truth ? 'True' : 'False'}
            <textarea
              value={lines[i]}
              placeholder="Write a statement or tap an idea"
              onChange={(e) => write(lines.map((v, j) => (j === i ? e.target.value : v)))}
            />
          </label>
          {ideas
            .filter((s) => s.truth === truth)
            .slice(i * 2, i * 2 + 2)
            .map((s, k) => (
              <button key={k} onClick={() => write(lines.map((v, j) => (j === i ? s.text : v)))}>
                {s.text}
              </button>
            ))}
        </div>
      ))}
      <div className="tool-grid">
        <button onClick={() => refresh(savantIdeas(state, id))}>More ideas</button>
        <button
          onClick={() => {
            reverse(!first);
            write([...lines].reverse());
          }}
        >
          Swap order
        </button>
      </div>
      <button
        className="primary"
        disabled={lines.some((l) => !l.trim()) || lines[0] === lines[1]}
        onClick={() => record([{ type: 'SavantTold', savantId: id, statements: lines, truths }])}
      >
        Record what I told them
      </button>
    </>
  );
}
