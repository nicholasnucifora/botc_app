import type { GameEvent } from '../engine/model/events';
import { useEffect, useState } from 'react';
import { getCharacter } from '../data/characters';
import { nightBehaviour } from '../engine/characters/registry';
import { nightContext } from '../engine/night/brief';
import { asSeenBy } from '../engine/selectors/life';
import { seatedPlayers } from '../engine/selectors/players';
import { fiddlerAvailable } from '../engine/characters/storyteller/fiddler';
import { allAnswered, type Answers } from '../engine/resolution/decisions';
import { remindersFor } from '../ui/components/grimoireSeat';
import { HoldButton } from '../ui/components/HoldButton';
import { Art } from './People';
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
      done: (id: string) => void;
    }
  | { kind: 'token'; id: string; done: () => void }
  | { kind: 'spy'; state: State; done: () => void };
export type Handoff = Hand | { kind: 'locked' };
export type NightControls = {
  log: GameEvent[];
  target: string;
  pick: (id: string) => void;
  record: RecordEvents;
  resolve: RecordEvents;
  share: (h: Hand) => void;
  light: boolean;
  width: number;
};

function Book({
  state,
  choose,
  spy = false,
}: {
  state: State;
  choose?: (id: string) => void;
  spy?: boolean;
}) {
  return (
    <div className="night-book">
      {seatedPlayers(state).map((p) => {
        const marks = remindersFor(p, state).filter((m) => !spy || m.characterId !== 'zenomancer');
        const child = (
          <>
            <div>
              <Art id={p.characterId!} />
              {!p.alive && <Drape />}
            </div>
            <b>{p.name}</b>
            {getCharacter(p.characterId!).name}
            {marks.map((m) => (
              <small key={m.key}>{m.label}</small>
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
export function OtherPass({
  hand,
  width,
  close,
}: {
  hand: Handoff;
  width: number;
  close: () => void;
}) {
  const [id, select] = useState('');
  const [back, lock] = useState(false);
  return (
    <main className="handoff fortune-pass" style={width ? { maxWidth: width } : undefined}>
      {hand.kind === 'locked' ? (
        <PassBack caption="Preview reloaded" finish={close} />
      ) : hand.kind === 'pick' ? (
        back ? (
          <PassBack
            finish={() => {
              close();
              hand.done(id);
            }}
          />
        ) : (
          <div className="finn-picker">
            <h1>{hand.prompt}</h1>
            <ChoiceCircle
              players={hand.players}
              picked={id ? [id] : []}
              choose={select}
              allowed={hand.allowed}
            >
              <strong>{hand.players.find((p) => p.id === id)?.name}</strong>
            </ChoiceCircle>
            <button className="primary" disabled={!id} onClick={() => lock(true)}>
              Confirm choice
            </button>
          </div>
        )
      ) : (
        <>
          {hand.kind === 'token' ? (
            <>
              <p>The player executed today was</p>
              <Art id={hand.id} />
              <h2>{getCharacter(hand.id).name}</h2>
            </>
          ) : (
            <div className="spy-book">
              <Book state={hand.state} spy />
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
  const [inPerson, show] = useState(false);
  const { target, pick } = controls;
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
          <button className="repeat-picks" onClick={() => show(!inPerson)}>
            Choose character
          </button>
        </div>
        {inPerson && (
          <Tokens
            ids={reading.script.characterIds.filter((v) => !clue.avoid?.includes(v))}
            selected={target}
            choose={(v) => {
              pick(v);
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
  const players = seatedPlayers(asSeenBy(state, actor.id));
  const allowed = (id: string) =>
    (behaviour.allowSelf || id !== actor.id) &&
    (!behaviour.canChoose || behaviour.canChoose(ctx, id));
  const select = (id: string) => {
    pick(id);
    answer({});
    show(false);
  };
  if (!target)
    return (
      <>
        {!ctx.sober && <p className="override">Impaired · The choice will have no effect.</p>}
        {inPerson ? (
          <div className="tool-content">
            <ChoiceCircle players={players} allowed={allowed} choose={select}>
              Who did {name} choose?
            </ChoiceCircle>
          </div>
        ) : (
          <button
            className="primary"
            onClick={() =>
              controls.share({
                kind: 'pick',
                players: players.map(({ id, name, alive }) => ({ id, name, alive })),
                prompt:
                  typeof behaviour.prompt === 'string' ? behaviour.prompt : behaviour.prompt(ctx),
                allowed,
                done: select,
              })
            }
          >
            Hand to {name}
          </button>
        )}
        <button className="repeat-picks" onClick={() => show(!inPerson)}>
          {inPerson ? 'Use the phone' : 'Record a pointed choice'}
        </button>
      </>
    );
  const decisions = behaviour.decisions?.(ctx, [target], answers) ?? [];
  const result = allAnswered(decisions, answers) ? behaviour.resolve(ctx, [target], answers) : null;
  return (
    <>
      <div className="situation-note">
        <strong>
          {name} chose {state.players[target]!.name}
        </strong>
        <button className="repeat-picks" onClick={() => select('')}>
          Choose again
        </button>
      </div>
      <div className="tool-content">
        <Decisions state={state} decisions={decisions} answers={answers} answer={answer} />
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
              <NoteTool state={state} record={record} goal={view === 'goal'} />
            )}
          </div>
        </Panel>
      )}
    </>
  );
}
