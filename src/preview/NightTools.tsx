import type { GameEvent } from '../engine/model/events';
import { useEffect, useState } from 'react';
import { getCharacter } from '../data/characters';
import { nightBehaviour } from '../engine/characters/registry';
import { chooseCount, choosePrompt } from '../engine/night/behaviour';
import { nightContext } from '../engine/night/brief';
import { asSeenBy } from '../engine/selectors/life';
import type { SeatPair } from '../engine/day/matron';
import { seatedPlayers } from '../engine/selectors/players';
import { fiddlerAvailable } from '../engine/characters/storyteller/fiddler';
import { allAnswered, type Answers } from '../engine/resolution/decisions';
import { RosterOverride } from '../app/friends';
import { GrimoireView } from '../ui/components/GrimoireView';
import { markText } from '../ui/components/reminderLayout';
import { remindersFor } from '../ui/components/grimoireSeat';
import { HoldButton } from '../ui/components/HoldButton';
import { Art, Face } from './People';
import { Drape, Icon } from './Art';
import { ChoiceCircle } from './ChoiceCircle';
import { Panel } from './Controls';
import { Decisions, Resolution, Rules, Tokens, type RecordEvents } from './DayActions';
import { Contest, NoteTool, PrivateNotes } from './Extras';
import { PassBack } from './Fortune';
import type { nightReading } from './situations';
type Reading = ReturnType<typeof nightReading>;
type State = Reading['state'];
type Hand =
  | {
      kind: 'pick';
      players: Reading['circle'];
      prompt: string;
      allowed: (id: string) => boolean;
      count: number;
      ordered: boolean;
      done: (ids: string[]) => void;
    }
  | { kind: 'goal'; text: string; clue: boolean; done: () => void }
  | { kind: 'arrival'; role: string; alignment: 'good' | 'evil'; demon?: string; done: () => void }
  | {
      kind: 'matron';
      players: { id: string; name: string; alive: boolean; movable: boolean }[];
      limit: number;
      done: (pairs: SeatPair[]) => void;
    }
  | { kind: 'token'; id: string; done: () => void }
  | { kind: 'spy'; state: State; done: () => void };
export type Handoff = Hand | { kind: 'locked' };
export type NightControls = {
  guide: (id: string) => void;
  log: GameEvent[];
  targets: string[];
  pick: (ids: string[]) => void;
  record: RecordEvents;
  resolve: RecordEvents;
  share: (h: Hand) => void;
  light: boolean;
  width: number;
};

function Book({ state, choose }: { state: State; choose?: (id: string) => void }) {
  return (
    <div className="night-book">
      {seatedPlayers(state).map((p) => {
        const marks = remindersFor(p, state);
        const child = (
          <>
            <div>
              <Art id={p.characterId!} />
              {!p.alive && <Drape />}
            </div>
            <b>{p.name}</b>
            {getCharacter(p.characterId!).name}
            {marks.map((m) => (
              <small key={m.key}>{markText(m)}</small>
            ))}
          </>
        );
        return choose ? (
          <button key={p.id} onClick={() => choose(p.id)}>
            {child}
          </button>
        ) : (
          <div key={p.id}>{child}</div>
        );
      })}
    </div>
  );
}
function selectPlayers(picked: string[], id: string, count: number) {
  return picked.includes(id) ? picked.filter((p) => p !== id) : [...picked, id].slice(-count);
}
function Selection({
  players,
  ids,
  ordered,
}: {
  players: Reading['circle'];
  ids: string[];
  ordered: boolean;
}) {
  return (
    <>
      {ids.map((id, i) => (
        <strong key={id}>
          {ordered ? i + 1 + '. ' : ''}
          {players.find((p) => p.id === id)?.name}
        </strong>
      ))}
    </>
  );
}
function SwapSeats({
  hand,
  close,
}: {
  hand: Extract<Hand, { kind: 'matron' }>;
  close: () => void;
}) {
  const [first, choose] = useState('');
  const [pairs, update] = useState<SeatPair[]>([]);
  const [back, finish] = useState(false);
  const players = hand.players.slice();
  for (const [a, b] of pairs) {
    const i = players.findIndex((p) => p.id === a),
      j = players.findIndex((p) => p.id === b);
    [players[i], players[j]] = [players[j]!, players[i]!];
  }
  if (back)
    return (
      <PassBack
        finish={() => {
          close();
          if (pairs.length) hand.done(pairs);
        }}
      />
    );
  return (
    <div className="finn-picker">
      <h1>Swap seats</h1>
      <ChoiceCircle
        animate
        players={players}
        picked={first ? [first] : []}
        allowed={(id) => pairs.length < hand.limit && !!players.find((p) => p.id === id)?.movable}
        choose={(id) => {
          if (!first) choose(id);
          else {
            if (first !== id) update([...pairs, [first, id]]);
            choose('');
          }
        }}
      >
        <strong>
          {pairs.length} of {hand.limit} swaps
        </strong>
        {!first && pairs.length > 0 && (
          <small>
            {pairs
              .at(-1)!
              .map((id) => players.find((p) => p.id === id)?.name)
              .join(' ↔ ')}
          </small>
        )}
        <small>
          {pairs.length === hand.limit
            ? 'Ready to return'
            : first
              ? 'Pick their partner'
              : 'Pick two seats'}
        </small>
      </ChoiceCircle>
      {pairs.length > 0 && (
        <button
          onClick={() => {
            choose('');
            update(pairs.slice(0, -1));
          }}
        >
          Undo last swap
        </button>
      )}
      <button className="primary" onClick={() => finish(true)}>
        {pairs.length ? 'Confirm swaps' : 'No swaps'}
      </button>
    </div>
  );
}
export function OtherPass({
  hand,
  width,
  close,
}: {
  hand: Handoff;
  width: number;
  close: () => void;
}) {
  const [ids, select] = useState<string[]>([]);
  const [back, lock] = useState(false);
  return (
    <main className="handoff fortune-pass" style={width ? { maxWidth: width } : undefined}>
      {hand.kind === 'matron' ? (
        <SwapSeats hand={hand} close={close} />
      ) : hand.kind === 'locked' ? (
        <PassBack finish={close} />
      ) : hand.kind === 'pick' ? (
        back ? (
          <PassBack
            finish={() => {
              close();
              hand.done(ids);
            }}
          />
        ) : (
          <div className="finn-picker">
            <h1>{hand.prompt}</h1>
            <ChoiceCircle
              players={hand.players}
              picked={ids}
              ordered={hand.ordered}
              choose={(id) => select(selectPlayers(ids, id, hand.count))}
              allowed={(id) =>
                hand.allowed(id) &&
                (hand.count === 1 || ids.length < hand.count || ids.includes(id))
              }
            >
              {hand.ordered && <small>In this order</small>}
              <Selection players={hand.players} ids={ids} ordered={hand.ordered} />
            </ChoiceCircle>
            <button
              className="primary"
              disabled={ids.length !== hand.count}
              onClick={() => lock(true)}
            >
              {hand.count === 1 ? 'Confirm choice' : 'Confirm choices'}
            </button>
          </div>
        )
      ) : (
        <>
          {hand.kind === 'goal' ? (
            <div className="goal-card">
              <small>{hand.clue ? 'Your clue' : 'Your private goal'}</small>
              <h2>{hand.text}</h2>
            </div>
          ) : hand.kind === 'arrival' ? (
            <div className="arrival">
              <Art id={hand.role} />
              <h2>You are the {getCharacter(hand.role).name}</h2>
              <p>You are {hand.alignment}.</p>
              {hand.alignment === 'evil' && hand.demon && (
                <>
                  <p>This is the Demon</p>
                  <Face name={hand.demon} />
                  <strong>{hand.demon}</strong>
                </>
              )}
            </div>
          ) : hand.kind === 'token' ? (
            <>
              <p>The player executed today was</p>
              <Art id={hand.id} />
              <h2>{getCharacter(hand.id).name}</h2>
            </>
          ) : (
            <div className="spy-book">
              <RosterOverride.Provider value={[]}>
                <GrimoireView state={hand.state} nightTable />
              </RosterOverride.Provider>
            </div>
          )}
          <HoldButton
            label="Return to Storyteller"
            onComplete={() => {
              close();
              hand.done();
            }}
          />
        </>
      )}
    </main>
  );
}
type Props = { reading: Reading; controls: NightControls };
export function OtherWake({
  reading,
  controls,
  role,
  name,
  advance,
}: Props & { role: string; name: string; advance: () => void }) {
  const { state } = reading;
  const [choosingToken, show] = useState(false);
  const { targets, pick } = controls;
  const target = targets[0] ?? '';
  const [answers, answer] = useState<Answers>({});
  const actor = state.players[name.toLowerCase()]!;
  const behaviour = nightBehaviour(role, 2);
  let serial = 0;
  const ctx = nightContext(
    state,
    2,
    actor,
    () => 'wake-' + state.reminders.length + '-' + serial++,
  );
  if (!actor.alive || actor.characterId !== role)
    return (
      <p>
        Skip this wake. {name} {actor.alive ? 'changed characters.' : 'is dead.'}
      </p>
    );
  if (behaviour?.kind === 'grimoire')
    return ctx.sober ? (
      <button
        className="primary"
        onClick={() => controls.share({ kind: 'spy', state, done: advance })}
      >
        Show {name} the Grimoire
      </button>
    ) : (
      <p>The Spy is impaired. Give the information in person.</p>
    );
  if (behaviour?.kind === 'character') {
    const clue = behaviour.answer(ctx);
    const id = target || clue.truth;
    return (
      <>
        <div className="situation-note">
          <strong>Leo was executed</strong>
          <p>
            {clue.truth
              ? 'Required · ' + getCharacter(clue.truth).name
              : 'Your choice · ' + (clue.avoid?.length ? 'Must be false' : 'Impaired')}
          </p>
          <button className="repeat-picks" onClick={() => show(!choosingToken)}>
            Choose character
          </button>
        </div>
        {choosingToken && (
          <Tokens
            ids={reading.script.characterIds.filter((v) => !clue.avoid?.includes(v))}
            selected={target}
            choose={(v) => {
              pick([v]);
              show(false);
            }}
          />
        )}
        {target && clue.truth && target !== clue.truth && (
          <p className="override">Manual override</p>
        )}
        <button
          className="primary"
          disabled={!id}
          onClick={() => id && controls.share({ kind: 'token', id, done: advance })}
        >
          {id ? 'Show ' + name + ' ' + getCharacter(id).name : 'Choose a character'}
        </button>
      </>
    );
  }
  if (behaviour?.kind !== 'choose') return null;
  const seen = asSeenBy(state, actor.id);
  const players = seatedPlayers(seen);
  const allowed = (id: string) =>
    (behaviour.allowSelf || id !== actor.id) &&
    (!behaviour.canChoose || behaviour.canChoose({ ...ctx, state: seen }, id));
  const count = chooseCount(behaviour, ctx);
  const ordered = count > 1 && !!behaviour.attackOrder;
  const select = (ids: string[]) => {
    pick(ids);
    answer({});
    show(false);
  };
  if (targets.length !== count)
    return (
      <>
        {!ctx.sober && <p className="override">Impaired · The choice will have no effect.</p>}
        <button
          className="primary"
          onClick={() =>
            controls.share({
              kind: 'pick',
              players: players.map(({ id, name, alive }) => ({ id, name, alive })),
              prompt: choosePrompt(behaviour, ctx),
              count,
              ordered,
              allowed,
              done: select,
            })
          }
        >
          Hand to {name}
        </button>
      </>
    );
  const decisions = behaviour.decisions?.(ctx, targets, answers) ?? [];
  const result = allAnswered(decisions, answers) ? behaviour.resolve(ctx, targets, answers) : null;
  return (
    <>
      <div className="situation-note choice-summary">
        <strong>
          {name} chose{' '}
          {targets.map((id) => state.players[id]!.name).join(ordered ? ' → ' : ' and ')}
        </strong>
        <button className="repeat-picks" onClick={() => select([])}>
          Choose again
        </button>
      </div>
      <div className="tool-content">
        <Decisions
          state={state}
          decisions={decisions}
          answers={answers}
          answer={answer}
          ordered={ordered}
        />
      </div>
      {result && (
        <>
          <p>{result.summary}</p>
          <button className="primary" onClick={() => controls.resolve(result.events)}>
            Confirm and continue
          </button>
        </>
      )}
    </>
  );
}

export function NightBook({ reading, controls }: Props) {
  const [view, set] = useState<'book' | 'rules' | 'goal' | 'silence' | 'contest' | 'leave' | null>(
    null,
  );
  const [id, pick] = useState('');
  const { state } = reading;
  const close = () => {
    set(null);
    pick('');
  };
  const record: RecordEvents = (events) => {
    close();
    controls.record(events);
  };
  useEffect(() => {
    const hide = () => {
      if (document.hidden) {
        set(null);
        pick('');
      }
    };
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, []);
  const player = state.players[id];
  return (
    <>
      <button className="book-toggle" onClick={() => set('book')}>
        <Icon name="book" />
        Grimoire
      </button>
      {view && (
        <Panel title="Grimoire" done={close} width={controls.width} light={controls.light}>
          <div className="tool-content">
            {view === 'book' ? (
              <>
                <Book state={state} choose={pick} />
                {player && (
                  <>
                    <p>
                      {player.name} · {getCharacter(player.characterId!).ability}
                    </p>
                    <button className="primary" onClick={() => controls.guide(player.characterId!)}>
                      <Icon name="book" /> Open {getCharacter(player.characterId!).name} guide
                    </button>
                    <button className="secondary" onClick={() => set('leave')}>
                      {player.name} must leave
                    </button>
                  </>
                )}
                <PrivateNotes state={state} record={record} />
                <div className="tool-grid">
                  <button onClick={() => set('rules')}>Fabled &amp; Loric</button>
                  {fiddlerAvailable(state) && (
                    <button onClick={() => set('contest')}>Call Fiddler</button>
                  )}
                  {state.storytellerCharacters.includes('zenomancer') && (
                    <button onClick={() => set('goal')}>Private goal</button>
                  )}
                  {state.storytellerCharacters.includes('hellslibrarian') && (
                    <button onClick={() => set('silence')}>Broke silence</button>
                  )}
                </div>
              </>
            ) : view === 'rules' ? (
              <Rules state={state} record={record} />
            ) : view === 'contest' ? (
              <Contest state={state} record={record} />
            ) : view === 'leave' ? (
              <Resolution state={state} record={record} start={{ kind: 'leave', playerId: id }} />
            ) : (
              <NoteTool
                share={controls.share}
                state={state}
                record={record}
                goal={view === 'goal'}
              />
            )}
          </div>
        </Panel>
      )}
    </>
  );
}
