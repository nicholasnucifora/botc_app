import { useState } from 'react';
import { getCharacter } from '../data/characters';
import { HoldButton } from '../ui/components/HoldButton';
import { Icon } from './Art';
import { bluffIdeas } from './sample';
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
      <div className="visit-player">
        <Face name={state.players[person]!.name} />
        <strong>{state.players[person]!.name} is juggling</strong>
        <span>{guesses.length} of 5</span>
      </div>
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
          <div className="visit-player target">
            <Face name={state.players[target]!.name} />
            Which character for {state.players[target]!.name}?
          </div>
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
  const [drafting, begin] = useState(real);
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
  if (!drafting)
    return (
      <>
        <strong>{person.name} · Bluff visit</strong>
        <p>Only offer ideas if they ask. Keep their visit private.</p>
        <button className="secondary" onClick={() => begin(true)}>
          They asked for bluff ideas
        </button>
        <button className="secondary" onClick={() => record([])}>
          Finish visit
        </button>
      </>
    );
  return (
    <Ideas
      person={person.name}
      rule={real ? savantRule(state, id) : 'bluff'}
      generate={() =>
        real
          ? savantIdeas(state, id).map(({ truth, text }) => ({ truth, text }))
          : bluffIdeas(seatedPlayers(state).map((p) => p.name)).map((text) => ({
              truth: null,
              text,
            }))
      }
      finish={(statements, truths) =>
        record(real ? [{ type: 'SavantTold', savantId: id, statements, truths }] : [])
      }
    />
  );
}

type Idea = { truth: boolean | null; text: string };
function Ideas({
  person,
  rule,
  generate,
  finish,
}: {
  person: string;
  rule: ReturnType<typeof savantRule> | 'bluff';
  generate: () => Idea[];
  finish: (statements: string[], truths: boolean[]) => void;
}) {
  const bluff = rule === 'bluff';
  const [deck, deal] = useState(generate);
  const [truths, setTruths] = useState([rule !== 'both-false', false]);
  const [kept, keep] = useState([false, false]);
  const [custom, write] = useState<(string | null)[]>([null, null]);
  const [positions, move] = useState([0, bluff || rule === 'both-false' ? 1 : 0]);
  const pools = truths.map((truth) => deck.filter((idea) => idea.truth === (bluff ? null : truth)));
  const lines = positions.map((n, i) => custom[i] ?? pools[i]![n]?.text ?? '');
  function next(i: number) {
    const pool = pools[i]!;
    const here = pool.findIndex((t) => t.text === lines[i]);
    const index = Array.from({ length: pool.length }, (_, j) => (here + j + 1) % pool.length).find(
      (j) => !lines.includes(pool[j]!.text),
    );
    if (index !== undefined) move(positions.map((n, j) => (i === j ? index : n)));
    else {
      const fresh = generate().filter(
        (v) => v.truth === (bluff ? null : truths[i]) && !lines.includes(v.text),
      );
      if (fresh.length) {
        deal(deck.concat(fresh));
        move(positions.map((n, j) => (i === j ? pool.length : n)));
      }
    }
  }
  const clean = lines.map((t) => t.trim());
  const valid = clean.every(Boolean) && clean[0] !== clean[1];
  return (
    <>
      <strong>Speak privately with {person}</strong>
      <p>
        {bluff
          ? 'Bluff only · Invented ideas, never checked against this game.'
          : rule === 'both-false'
            ? 'Vortox · Both statements must be false.'
            : rule === 'any'
              ? 'Their information can be unreliable. Choose the truth of each statement.'
              : 'Say these in either order. Vary which one you say first.'}
      </p>
      {truths.map((truth, i) => {
        const label = bluff ? 'Idea ' + (i + 1) : truth ? 'True' : 'False';
        const setCustom = (text: string | null) =>
          write(custom.map((v, j) => (j === i ? text : v)));
        return (
          <div key={i} className="clue-slot" data-kept={kept[i]}>
            <div>
              <strong>{label}</strong>
              {rule === 'any' && !kept[i] && (
                <button
                  onClick={() => {
                    setTruths(truths.map((v, j) => (j === i ? !v : v)));
                    setCustom(null);
                    move(positions.map((n, j) => (i === j ? (positions[1 - i] === 0 ? 1 : 0) : n)));
                  }}
                >
                  Switch to {truth ? 'false' : 'true'}
                </button>
              )}
              <button
                aria-pressed={kept[i]}
                disabled={!clean[i]}
                onClick={() => keep(kept.map((k, j) => (j === i ? !k : k)))}
              >
                {kept[i] ? (
                  <>
                    <Icon name="check" size={15} />
                    Kept
                  </>
                ) : (
                  'Keep'
                )}
              </button>
            </div>
            {custom[i] !== null ? (
              <textarea
                aria-label={label + ' in your words'}
                value={custom[i] ?? ''}
                disabled={kept[i]}
                onChange={(e) => setCustom(e.target.value)}
              />
            ) : (
              <button className="clue-text" disabled={kept[i]} onClick={() => next(i)}>
                {lines[i] || 'Write your own clue'}
              </button>
            )}
            {!kept[i] && (
              <div>
                <button onClick={() => setCustom(custom[i] === null ? '' : null)}>
                  {custom[i] === null ? 'Use my own' : 'See ideas'}
                </button>
                {custom[i] === null && (
                  <button onClick={() => next(i)}>
                    <Icon name="refresh" size={14} />
                    Next idea
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
      {valid ? (
        <HoldButton
          label={'Told ' + person + ' in person'}
          onComplete={() => finish(clean, truths)}
        />
      ) : (
        <p>Choose two different statements.</p>
      )}
    </>
  );
}
