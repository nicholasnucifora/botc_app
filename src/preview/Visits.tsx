import { useState } from 'react';
import { getCharacter } from '../data/characters';
import { BluffVisit, SavantClues } from '../ui/screens/day/SavantClues';
import { seatedPlayers } from '../engine/selectors/players';
import { nextSavantIdea, savantStrengthFor, savantRule } from '../engine/day/savant';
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
      <div className="visit-player">
        <Face name={state.players[person]!.name} />
        <strong>{state.players[person]!.name} is juggling</strong>
        <span>{guesses.length} of 5</span>
      </div>
      {guesses.map((g, i) => (
        <button
          className="guess"
          aria-label={
            'Remove ' + state.players[g.playerId]!.name + ' · ' + getCharacter(g.characterId).name
          }
          key={i}
          onClick={() => set(guesses.filter((_, j) => i !== j))}
        >
          <Face name={state.players[g.playerId]!.name} />
          {state.players[g.playerId]!.name}
          <Art id={g.characterId} />
          {getCharacter(g.characterId).name}
        </button>
      ))}
      {target ? (
        <>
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
            <ChoiceCircle
              players={players}
              choose={select}
              marks={[{ id: person, label: 'Juggler', kind: 'by' }]}
              picked={guesses.map((g) => g.playerId)}
            >
              <strong className="by">{state.players[person]!.name}</strong>
              <small>Guess {guesses.length + 1} of 5</small>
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

function Savant({ table: { state, day }, id, record }: Props & { id: string }) {
  const person = state.players[id]!;
  const real = isRealUser(state, 'savant', id);
  const previous = state.savantVisits.find((v) => v.savantId === id && v.day === day);
  if (real && previous)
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
  if (!real)
    return (
      <BluffVisit
        person={person.name}
        names={seatedPlayers(state).map((p) => p.name)}
        close={() => record([])}
      />
    );
  return (
    <Ideas
      person={person.name}
      rule={savantRule(state, id)}
      generate={(truth, avoid) =>
        nextSavantIdea(
          state,
          id,
          {
            truth,
            strength: savantStrengthFor(day),
            notKeys: avoid.map((idea) => idea.key),
            notTexts: avoid.map((idea) => idea.text),
          },
          Math.floor(Math.random() * 100000),
        ).idea ?? { truth, text: '', key: null }
      }
      finish={(statements, truths) =>
        record([{ type: 'SavantTold', savantId: id, statements, truths }])
      }
    />
  );
}

type Idea = { truth: boolean; text: string; key: string | null };
function Ideas({
  person,
  rule,
  generate,
  finish,
}: {
  person: string;
  rule: ReturnType<typeof savantRule>;
  generate: (truth: boolean, avoid: Idea[]) => Idea;
  finish: (statements: string[], truths: boolean[]) => void;
}) {
  const [ideas, setIdeas] = useState(() => {
    const first = generate(rule !== 'both-false', []);
    return [first, generate(false, [first])];
  });
  function refresh(i: 0 | 1, flip = false) {
    const truth = ideas[i]!.truth;
    const idea = generate(flip ? !truth : truth, ideas);
    setIdeas(ideas.map((current, j) => (i === j ? idea : current)));
  }
  const clean = ideas.map((idea) => idea.text.trim());
  const valid = clean.every(Boolean) && clean[0] !== clean[1];
  return (
    <>
      <SavantClues
        person={person}
        lines={ideas}
        next={(i) => refresh(i)}
        flip={rule === 'any' ? (i) => refresh(i, true) : undefined}
        finish={
          valid
            ? () =>
                finish(
                  clean,
                  ideas.map((idea) => idea.truth),
                )
            : undefined
        }
      >
        <p>
          {rule === 'both-false'
            ? 'Vortox · Both statements must be false.'
            : rule === 'any'
              ? 'Their information can be unreliable. Choose the truth of each statement.'
              : 'Tap either clue to change just that one. Say them in either order.'}
        </p>
      </SavantClues>
      {!valid && <p>Choose two different statements.</p>}
    </>
  );
}
