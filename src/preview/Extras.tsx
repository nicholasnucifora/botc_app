import { HoldButton } from '../ui/components/HoldButton';
import type { NightControls } from './NightTools';
import { useState } from 'react';
import { apply } from '../engine/testing/builders';
import { seatedPlayers } from '../engine/selectors/players';
import { canHaveGoal, goalFor } from '../engine/characters/storyteller/zenomancer';
import {
  fiddlerDemons,
  canPickFiddler,
  fiddlerPair,
  fiddlerPlayers,
  fiddlerResult,
} from '../engine/characters/storyteller/fiddler';
import { ChoiceCircle } from './ChoiceCircle';
import type { GameEvent } from '../engine/model/events';
import type { GameState } from '../engine/model/state';
import type { RecordEvents } from './DayActions';
import { Face } from './People';

type Props = { state: GameState; record: RecordEvents };
export function Contest({ state, record }: Props) {
  const [pick, choose] = useState('');
  const [counts, count] = useState(['', '']);
  const demon = fiddlerDemons(state)[0]!;
  const events: GameEvent[] = [{ type: 'FiddlerStarted', demonId: demon.id }];
  const begun = apply(state, ...events);
  if (!pick)
    return (
      <>
        <p>
          Stop play and ask {demon.name} privately to choose an opposing player. Record their choice
          here.
        </p>
        <ChoiceCircle
          players={seatedPlayers(state)}
          choose={choose}
          allowed={(id) => canPickFiddler(begun, id)}
        />
      </>
    );
  events.push({ type: 'FiddlerPicked', playerId: pick });
  const pair = fiddlerPair(apply(state, ...events));
  if (!pair)
    return (
      <>
        <p>Same team. Ask for another choice in private.</p>
        <button className="secondary" onClick={() => choose('')}>
          Choose again
        </button>
      </>
    );
  events.push({ type: 'FiddlerRevealed' });
  const limit = fiddlerPlayers(state).length;
  const valid = counts.every((n) => /^\d+$/.test(n) && Number(n) <= limit);
  if (valid)
    for (const index of [0, 1] as const)
      events.push({ type: 'FiddlerCounted', index, hands: Number(counts[index]) });
  const win = valid && fiddlerResult(apply(state, ...events));
  return (
    <>
      <p>
        Allow a minute or two to talk, then count hands for each player to win. Everyone can vote
        for either, both or neither. Evil wins ties.
      </p>
      {pair.map((p, i) => (
        <label className="guess" key={p.id}>
          <Face name={p.name} />
          {p.name}
          <input
            aria-label={p.name + ' votes'}
            type="number"
            min="0"
            max={limit}
            inputMode="numeric"
            value={counts[i]}
            onChange={(e) => count(counts.map((n, j) => (i === j ? e.target.value : n)))}
          />
        </label>
      ))}
      <button
        className="primary"
        data-win={win ? win.winner : undefined}
        disabled={!win}
        onClick={() => win && record([...events, { type: 'GameEnded', ...win }])}
      >
        {win
          ? Number(counts[0]) === Number(counts[1])
            ? 'Tie · Evil wins'
            : pair[Number(counts[0]) > Number(counts[1]) ? 0 : 1]!.name +
              ' wins · ' +
              (win.winner === 'good' ? 'Good' : 'Evil') +
              ' wins'
          : 'Enter both totals'}
      </button>
    </>
  );
}

export function NoteTool({
  state,
  record,
  goal,
  share,
}: Props & { goal: boolean; share: NightControls['share'] }) {
  const [id, pick] = useState('');
  const [text, write] = useState('');
  if (!id)
    return (
      <ChoiceCircle
        players={seatedPlayers(state)}
        allowed={(playerId) => !goal || canHaveGoal(state, playerId)}
        choose={pick}
      >
        Who is it for?
      </ChoiceCircle>
    );
  const existing = goalFor(state, id);
  const due = existing?.stage === 'achieved';
  const note = text.trim();
  const player = state.players[id]!;
  const given = () =>
    record([
      due
        ? { type: 'ZenomancerClueGiven', playerId: id, clue: note }
        : { type: 'ZenomancerGoalSet', playerId: id, goal: note, given: true },
    ]);
  return (
    <>
      <strong>{player.name}</strong>
      {goal && existing && <p>{existing.goal}</p>}
      <div className="ideas">
        <label>
          {goal ? (due ? 'One true clue' : 'Private goal') : 'Consequence · Private reminder'}
          <textarea value={text} maxLength={250} onChange={(e) => write(e.target.value)} />
        </label>
      </div>
      {goal ? (
        <>
          <button
            className="primary"
            disabled={!note}
            onClick={() => share({ kind: 'goal', clue: due, text: note, done: given })}
          >
            Show {player.name} on the phone
          </button>
          {note && (
            <HoldButton
              label={due ? 'Clue given in person' : 'Goal given in person'}
              onComplete={given}
            />
          )}
          {existing?.stage === 'active' && (
            <button
              className="secondary"
              onClick={() => record([{ type: 'ZenomancerGoalAchieved', playerId: id }])}
            >
              Goal achieved
            </button>
          )}
        </>
      ) : (
        <>
          <button
            className="primary"
            disabled={!note}
            onClick={() =>
              record([
                {
                  type: 'LibrarianConsequenceSet',
                  playerId: id,
                  reminderId: crypto.randomUUID(),
                  reminder: { note, when: state.phase.kind === 'night' ? 'day' : 'night' },
                },
              ])
            }
          >
            Remind me {state.phase.kind === 'night' ? 'tomorrow' : 'tonight'}
          </button>
          <button
            className="secondary"
            onClick={() =>
              record([{ type: 'LibrarianRuling', playerId: id, outcome: 'no-consequence' }])
            }
          >
            No consequence
          </button>
        </>
      )}
    </>
  );
}
export function PrivateNotes({ state, record }: Props) {
  return (
    <>
      {state.librarianCases.map((c) => (
        <div className="situation-note" key={c.reminderId}>
          <strong>{state.players[c.playerId]?.name} · Hell’s Librarian</strong>
          <p>{c.reminder?.note}</p>
          <button
            className="secondary"
            onClick={() =>
              record([
                {
                  type: 'LibrarianConsequenceSet',
                  playerId: c.playerId,
                  reminderId: c.reminderId,
                  reminder: null,
                },
              ])
            }
          >
            Dismiss
          </button>
        </div>
      ))}
    </>
  );
}
