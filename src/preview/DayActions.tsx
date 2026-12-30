import { Contest, NoteTool, PrivateNotes } from './Extras';
import { fiddlerAvailable } from '../engine/characters/storyteller/fiddler';
import { useState, useEffect } from 'react';
import { getCharacter } from '../data/characters';
import { GUIDE_GROUPS } from '../data/guide/characters';
import { dayActors, dayIsOver, proposeDayAction } from '../engine/day/actions';
import { doomsayerCallers } from '../engine/day/doomsayer';
import {
  canNominate,
  canBeNominated,
  canVote,
  nominationsOn,
  voteCount,
  tracksNominations,
} from '../engine/day/nominations';
import { seatedPlayers } from '../engine/selectors/players';
import { canEndExtra, storytellerGroups } from '../engine/setup/storytellerChoices';
import { allAnswered, type Answers } from '../engine/resolution/decisions';
import { proposeLeave } from '../engine/resolution/leave';
import { duskWin } from '../engine/resolution/wins';
import type { GameEvent } from '../engine/model/events';
import { apply } from '../engine/testing/builders';
import { dayToolsOnScript, holders } from '../ui/screens/day/dayAbilities';
import {
  actionTitle,
  pickPrompt,
  preview,
  toAction,
  type ActionStart,
} from '../ui/screens/day/dayActions';
import { Art } from './People';
import { evilTeam } from '../engine/night/plan';
import { hiddenIdentities } from '../engine/selectors/storyteller';
import { amigoChoices, announceAmigo } from '../engine/day/gnome';
import { matronLimit, canMoveSeat, matronPlan } from '../engine/day/matron';
import type { NightControls } from './NightTools';
import { Icon } from './Art';
import { ChoiceCircle } from './ChoiceCircle';
import { Panel } from './Controls';
import type { dayTable } from './situations';
import { Visit, Duchess } from './Visits';

export type Table = ReturnType<typeof dayTable>;
export type RecordEvents = (events: GameEvent[]) => void;
type Props = {
  table: Table;
  record: RecordEvents;
  share: NightControls['share'];
  privateView: boolean;
};
export type Tool =
  | { kind: 'matron'; actorId: string }
  | ActionStart
  | 'vote'
  | 'join'
  | 'rules'
  | 'savant'
  | 'juggler'
  | 'duchess'
  | 'dusk'
  | 'goal'
  | 'silence'
  | 'contest';

export function Tokens({
  ids,
  choose,
  selected,
}: {
  ids: readonly string[];
  choose: (id: string) => void;
  selected?: string;
}) {
  return (
    <div className="tool-tokens">
      {ids.map((id) => (
        <button key={id} aria-pressed={id === selected} onClick={() => choose(id)}>
          <Art id={id} />
          {getCharacter(id).name}
        </button>
      ))}
    </div>
  );
}
export function Decisions({
  state,
  decisions,
  answers,
  answer,
}: {
  state: Table['state'];
  decisions: import('../engine/resolution/decisions').Decision[];
  answers: Answers;
  answer: (v: Answers) => void;
}) {
  return (
    <>
      {' '}
      {decisions.map((d) => {
        const choose = (value: string) => answer({ ...answers, [d.id]: value });
        const selected = answers[d.id];
        const players =
          d.pick === 'player'
            ? d.options.filter((o) => state.players[o.value]).map((o) => o.value)
            : [];
        return (
          <div key={d.id}>
            <p>{d.question}</p>
            {players.length > 0 && (
              <ChoiceCircle
                players={seatedPlayers(state)}
                picked={selected ? [selected] : []}
                allowed={(id) => players.includes(id)}
                choose={choose}
              />
            )}
            <div className="tool-grid">
              {d.options
                .filter((o) => !players.includes(o.value))
                .map((o) => (
                  <button
                    key={o.value}
                    aria-pressed={o.value === selected}
                    onClick={() => choose(o.value)}
                  >
                    {o.label}
                  </button>
                ))}
            </div>
          </div>
        );
      })}
    </>
  );
}
export function Resolution({
  start,
  state,
  record,
}: {
  state: Table['state'];
  record: RecordEvents;
  start: ActionStart;
}) {
  const [target, select] = useState(start.playerId);
  const [answers, answer] = useState<Answers>({});
  if (!target)
    return (
      <>
        <p>{pickPrompt(state, start)}</p>
        <ChoiceCircle
          players={seatedPlayers(state)}
          allowed={(id) => !preview(state, start, id).blocked}
          choose={select}
        />
      </>
    );
  let count = 0;
  const p =
    state.phase.kind === 'night'
      ? proposeLeave(
          state,
          target,
          answers,
          () => 'leave-' + state.reminders.length + '-' + count++,
        )
      : proposeDayAction(
          state,
          toAction(start, target),
          answers,
          () => 'preview-' + state.reminders.length + '-' + count++,
        );
  return (
    <>
      <strong>{actionTitle(state, start, target)}</strong>
      {p.blocked && <p>{p.blocked}</p>}
      <Decisions state={state} decisions={p.decisions} answers={answers} answer={answer} />
      {p.lines.map((line, i) => (
        <p key={i}>{line.text}</p>
      ))}
      {p.win && <p>{p.win.reason}</p>}
      {!p.blocked && (
        <button
          className="primary"
          disabled={!allAnswered(p.decisions, answers)}
          onClick={() => record(p.win ? [...p.events, { type: 'GameEnded', ...p.win }] : p.events)}
        >
          {p.win ? 'Confirm · ' + p.win.winner + ' wins' : 'Confirm'}
        </button>
      )}
      {!start.playerId && (
        <button
          className="secondary"
          onClick={() => {
            answer({});
            select(undefined);
          }}
        >
          Choose again
        </button>
      )}
    </>
  );
}

function Vote({ table: { day, state }, record, privateView }: Props) {
  const [by, setBy] = useState('');
  const [who, setWho] = useState('');
  const [hands, change] = useState<GameEvent[]>([]);
  const players = seatedPlayers(state);
  if (!by || !who)
    return (
      <>
        <ChoiceCircle
          players={players}
          marks={by ? [{ id: by, label: 'Nominator', kind: 'by' }] : []}
          choose={by ? setWho : setBy}
          allowed={(id) => (by ? canBeNominated(state, id, day) : canNominate(state, id, day))}
        >
          {by ? (
            <>
              <strong className="by">{state.players[by]!.name}</strong>
              <small>nominated whom?</small>
            </>
          ) : (
            'Who nominated?'
          )}
        </ChoiceCircle>
        {by && (
          <button className="secondary" onClick={() => setBy('')}>
            Change nominator
          </button>
        )}
      </>
    );
  const nominationId =
    'sample-' +
    (state.nominations.reduce((max, n) => Math.max(max, Number(n.id.split('-')[1]) || 0), 0) + 1);
  const events: GameEvent[] = [
    { type: 'NominationMade', nominationId, nominatorId: by, nomineeId: who },
    ...hands,
  ];
  const next = apply(state, ...events);
  const vote = next.nominations.at(-1)!;
  return (
    <>
      <p>Tap each person who raised a hand. Tap again to undo.</p>
      <ChoiceCircle
        players={players}
        marks={
          by === who
            ? [{ id: by, label: 'Self-nomination', kind: 'both' }]
            : [
                { id: by, label: 'Nominator', kind: 'by' },
                { id: who, label: 'Nominee', kind: 'target' },
              ]
        }
        picked={vote.voterIds}
        allowed={(id) => canVote(next, vote, id)}
        choose={(voterId) =>
          change([
            ...hands,
            {
              type: 'VoteRecorded',
              nominationId,
              voterId,
              voted: !vote.voterIds.includes(voterId),
              fixedRound: true,
            },
          ])
        }
      >
        <span className="vote-pair">
          <b className="by">{state.players[by]!.name}</b> <small>nominated</small>{' '}
          <b className="target">{state.players[who]!.name}</b>
        </span>
        <b>
          {voteCount(next, vote)} {voteCount(next, vote) === 1 ? 'vote' : 'votes'}
        </b>
      </ChoiceCircle>
      {privateView && (
        <div className="vote-flags">
          {holders(state, 'towncrier').length > 0 && (
            <span>
              <Art id="towncrier" />
              Town Crier ·{' '}
              {next.dayFlags[day]?.minionNominated
                ? 'Minion nominated'
                : 'No Minion nomination yet'}
            </span>
          )}
          {holders(state, 'flowergirl').length > 0 && (
            <span>
              <Art id="flowergirl" />
              Flowergirl · {next.dayFlags[day]?.demonVoted ? 'Demon voted' : 'No Demon vote yet'}
            </span>
          )}
        </div>
      )}
      <div className="vote-buttons">
        <button
          className="secondary"
          onClick={() => {
            setWho('');
            change([]);
          }}
        >
          Change nominee
        </button>
        <button className="primary" onClick={() => record(events)}>
          Record vote
        </button>
      </div>
    </>
  );
}

function Join({ table: { state }, record, share }: Props) {
  const [alignment, setAlignment] = useState<'evil' | 'good'>();
  const [amigo, assign] = useState('');
  const [role, choose] = useState('');
  const [after, seat] = useState('');
  const name = ['Ivy', 'Finn', 'Zoe', 'Alex', 'Max'].find((n) => !state.players[n.toLowerCase()])!;
  const playerId = name.toLowerCase();
  const ids = GUIDE_GROUPS.find((g) => g.id === 'travellers')!.characterIds.filter(
    (id) => !seatedPlayers(state).some((p) => p.characterId === id),
  );
  if (!role)
    return (
      <>
        <p>Choose {name}’s Traveller</p>
        <Tokens ids={ids} choose={choose} />
      </>
    );
  if (!after)
    return (
      <>
        <p>Who sits immediately before {name}, clockwise?</p>
        <ChoiceCircle players={seatedPlayers(state)} choose={seat} />
        <button className="secondary" onClick={() => seat('host')}>
          After Robin
        </button>
      </>
    );
  if (!alignment)
    return (
      <>
        <p>Choose {name}’s team privately.</p>
        <div className="tool-grid">
          {(['good', 'evil'] as const).map((side) => (
            <button key={side} onClick={() => setAlignment(side)}>
              {side === 'evil' ? 'Evil' : 'Good'}
            </button>
          ))}
        </div>
      </>
    );
  const events: GameEvent[] = [
    { type: 'PlayerSeated', playerId, name, seatIndex: state.seating.indexOf(after) + 1 },
    { type: 'CharacterAssigned', playerId, characterId: role },
    { type: 'TravellerAlignmentSet', playerId, alignment },
  ];
  const joined = apply(state, ...events);
  if (role === 'gnome') {
    const actor = joined.players[playerId]!;
    if (!amigo)
      return (
        <>
          <p>Pick {name}’s amigo. Announce the pair without revealing their team.</p>
          <ChoiceCircle
            players={seatedPlayers(state)}
            allowed={(id) => amigoChoices(joined, actor).some((p) => p.id === id)}
            choose={assign}
          />
          <button className="secondary" onClick={() => setAlignment(undefined)}>
            Change team
          </button>
        </>
      );
    events.push(...announceAmigo(joined, actor, amigo, crypto.randomUUID()));
  }
  const hidden = hiddenIdentities(state);
  return (
    <>
      <strong>
        {name} · {getCharacter(role).name} · {alignment}
      </strong>
      <p>
        {hidden
          ? 'Announce a new Traveller without revealing their character or team.'
          : 'Announce ' +
            name +
            ' as the ' +
            getCharacter(role).name +
            '. ' +
            getCharacter(role).ability}
      </p>
      {amigo && (
        <p>
          Announce {state.players[amigo]!.name} as {name}’s amigo.
        </p>
      )}
      <button
        className="primary"
        onClick={() => {
          if (hidden) return record(events);
          const demon = alignment === 'evil' ? evilTeam(joined).demon?.name : undefined;
          share({
            kind: 'arrival',
            role,
            alignment,
            ...(demon && { demon }),
            done: () => record(events),
          });
        }}
      >
        {hidden ? 'Add Traveller' : 'Hand to ' + name}
      </button>
      <button
        className="secondary"
        onClick={() => {
          assign('');
          setAlignment(undefined);
        }}
      >
        Change team
      </button>
    </>
  );
}
export function Rules({ state, record }: { state: Table['state']; record: RecordEvents }) {
  const [id, choose] = useState('');
  const active = state.storytellerCharacters;
  const add = storytellerGroups(state)
    .flatMap((g) => g.items.map((i) => i.character.id))
    .filter((i) => !active.includes(i));
  if (!id)
    return (
      <>
        {add.length > 0 && (
          <>
            <strong>Add a Fabled</strong>
            <Tokens ids={add} choose={choose} />
          </>
        )}
        {active.length > 0 && (
          <>
            <strong>In play</strong>
            <Tokens ids={active} choose={choose} />
          </>
        )}
      </>
    );
  const remove = active.includes(id);
  const role = getCharacter(id);
  return (
    <>
      <strong>{role.name}</strong>
      <p>{role.ability}</p>
      {remove && !canEndExtra(state, id) ? (
        <p>Stays in play.</p>
      ) : (
        <>
          <p>
            Tell everyone {role.name}{' '}
            {remove ? 'is leaving play.' : 'is now in play and explain its ability.'}
          </p>
          <button
            className="primary"
            onClick={() =>
              record([
                {
                  type: remove ? 'StorytellerCharacterRemoved' : 'StorytellerCharacterAdded',
                  characterId: id,
                },
              ])
            }
          >
            Announced · {remove ? 'Remove' : 'Add'} {role.name}
          </button>
        </>
      )}
      <button className="secondary" onClick={() => choose('')}>
        Back to rules
      </button>
    </>
  );
}

export function DayActions({
  table,
  share,
  record,
  width,
  light,
  privateView,
}: Props & { width: number; light: boolean }) {
  const [panel, open] = useState<{ tool: Tool; label: string } | null>(null);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) open(null);
    };
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, []);
  const { state, day, rules } = table;
  const actors = dayActors(state);
  const over = dayIsOver(state);
  const nominations = state.nominationsOpen;
  const voting = nominations && (tracksNominations(state) || !!actors.butcher);
  const votes = nominationsOn(state, day);
  const props = {
    table,
    share,
    privateView,
    record: (events: GameEvent[]) => {
      open(null);
      record(events);
    },
  };
  if (state.result || state.phase.kind !== 'day')
    return (
      <div className="situation-note">
        <strong>
          {state.result
            ? state.result.winner === 'good'
              ? 'Good wins'
              : 'Evil wins'
            : 'Night ' + (day + 1)}
        </strong>
        <p>
          {state.result?.reason ?? 'The day has ended. Use Undo to return or open a Night example.'}
        </p>
      </div>
    );
  const button = (label: string, tool: Tool, icon?: string) => {
    // An action on an individual seat (e.g. a Tinker death) never replaces a general one.
    const kind = typeof tool === 'string' ? tool : tool.kind;
    if (
      privateView &&
      kind !== 'execute' &&
      kind !== 'death' &&
      table.notices.some(
        ({ act }) =>
          act?.kind === kind && (typeof tool === 'string' || act.actorId === tool.actorId),
      )
    )
      return null;
    return (
      <button key={label} onClick={() => open({ tool, label })}>
        {icon && <Art id={icon} />}
        {label}
      </button>
    );
  };
  const flag = (
    role: string,
    field: 'demonVoted' | 'minionNominated' | 'gossipTrue',
    label: string,
  ) => {
    const checked = !!state.dayFlags[day]?.[field];
    return (
      holders(state, role).length > 0 && (
        <button
          aria-pressed={checked}
          onClick={() => record([{ type: 'DayFlagSet', flag: field, value: !checked }])}
        >
          <Art id={role} />
          {label}
          {checked ? ' ✓' : ''}
        </button>
      )
    );
  };
  const visits = dayToolsOnScript(state).filter((t) => privateView || t.kind !== 'savant');
  return (
    <>
      {state.jugglerGuesses
        .filter((g) => g.day === day)
        .map((g) => (
          <details className="day-tools" key={g.jugglerId}>
            <summary>
              {state.players[g.jugglerId]!.name}’s guesses · {g.guesses.length}
              <Icon name="down" />
            </summary>
            {g.guesses.map((guess, i) => (
              <p key={i}>
                {state.players[guess.playerId]!.name} · {getCharacter(guess.characterId).name}
              </p>
            ))}
          </details>
        ))}
      {visits.length > 0 && (
        <div className="tool-grid">{visits.map((t) => button(t.label, t.kind, t.kind))}</div>
      )}
      {voting && !over && !actors.butcher?.nomination && (
        <div className="tool-grid">
          {button(actors.butcher ? 'Butcher nomination' : 'Record nomination', 'vote')}
        </div>
      )}
      {voting && votes.length > 0 && (
        <details className="day-tools">
          <summary>
            Votes today · {votes.length}
            <Icon name="down" />
          </summary>
          {votes.map((n) => (
            <div className="vote-entry" key={n.id}>
              {state.players[n.nominatorId]!.name} → {state.players[n.nomineeId]!.name} ·{' '}
              {voteCount(state, n)}
              <button onClick={() => record([{ type: 'NominationRemoved', nominationId: n.id }])}>
                Remove
              </button>
            </div>
          ))}
        </details>
      )}
      {privateView && (
        <>
          <div className="tool-grid">
            {nominations && flag('flowergirl', 'demonVoted', 'Demon voted')}
            {nominations && flag('towncrier', 'minionNominated', 'Minion nominated')}
            {flag('gossip', 'gossipTrue', 'Gossip was true')}
          </div>
          <PrivateNotes state={state} record={record} />
          <details className="day-tools">
            <summary>
              Day actions <Icon name="down" />
            </summary>
            <div className="tool-grid">
              {actors.slayers.map((p) =>
                button('Slayer shot · ' + p.name, { kind: 'slayer', actorId: p.id }, 'slayer'),
              )}
              {nominations &&
                actors.virgins.map((p) =>
                  button(
                    'Virgin nominated · ' + p.name,
                    { kind: 'virgin', actorId: p.id },
                    'virgin',
                  ),
                )}
              {nominations &&
                actors.gunslinger &&
                button(
                  'Gunslinger shot',
                  { kind: 'gunslinger', actorId: actors.gunslinger.id },
                  'gunslinger',
                )}
              {nominations &&
                actors.cursed.length > 0 &&
                button('Cursed nomination', { kind: 'witch' }, 'witch')}
              {nominations &&
                actors.judge &&
                button(
                  'Judge blocks execution',
                  { kind: 'judge', actorId: actors.judge.id, verdict: 'fail' },
                  'judge',
                )}
              {actors.klutz &&
                button('Klutz chooses', { kind: 'klutz', actorId: actors.klutz.id }, 'klutz')}
              {actors.moonchild &&
                button(
                  'Moonchild chooses',
                  { kind: 'moonchild', actorId: actors.moonchild.id },
                  'moonchild',
                )}
              {doomsayerCallers(state).length > 0 &&
                button('Doomsayer called', { kind: 'doomsayer' }, 'doomsayer')}
              {rules.includes('duchess') && button('Duchess visitors', 'duchess', 'duchess')}
              {actors.matron &&
                button(
                  'Matron swaps seats',
                  { kind: 'matron', actorId: actors.matron.id },
                  'matron',
                )}
              {actors.travellers.length > 0 && button('Exile', { kind: 'exile' })}
              {rules.includes('zenomancer') && button('Private goal', 'goal', 'zenomancer')}
              {rules.includes('hellslibrarian') &&
                button('Broke silence', 'silence', 'hellslibrarian')}
              {fiddlerAvailable(state) && button('Call Fiddler', 'contest', 'fiddler')}
              {button('Someone died', { kind: 'death' })}
              {button('Someone left', { kind: 'leave' })}
              {Object.keys(state.players).length < 15 && button('Add Traveller', 'join')}
              {button('Fabled & Loric', 'rules')}
            </div>
          </details>
          {(nominations || actors.mad.length > 0 || actors.butcher) && (
            <div className="tool-grid">
              {over ? (
                <button disabled>Executed today</button>
              ) : (
                button(actors.butcher ? 'Butcher execution' : 'Execution', {
                  kind: 'execute',
                  playerId: actors.butcher?.nomination?.nomineeId,
                })
              )}
            </div>
          )}
          {nominations && (
            <button
              className="primary"
              onClick={() => open({ tool: 'dusk', label: 'End the day' })}
            >
              End the day
              <Icon name="arrow" />
            </button>
          )}
        </>
      )}
      {panel && (
        <Panel
          title={panel.label}
          done={() => open(null)}
          width={width}
          light={light}
          closeLabel="Cancel"
        >
          <DayTool tool={panel.tool} {...props} />
        </Panel>
      )}
    </>
  );
}
export function DayTool({ tool, ...props }: Props & { tool: Tool }) {
  const { state, day } = props.table;
  const win = tool === 'dusk' ? duskWin(state, day) : null;
  return (
    <div className="tool-content">
      {typeof tool === 'object' && tool.kind === 'matron' ? (
        <button
          className="primary"
          onClick={() => {
            const { actorId } = tool;
            props.share({
              kind: 'matron',
              limit: matronLimit(state, actorId),
              players: seatedPlayers(state).map(({ id, name, alive }) => ({
                id,
                name,
                alive,
                movable: canMoveSeat(state, id),
              })),
              done: (pairs) => {
                const plan = matronPlan(state, actorId, pairs);
                if (plan) props.record([plan.event]);
              },
            });
          }}
        >
          Hand to {state.players[tool.actorId]?.name}
        </button>
      ) : typeof tool === 'object' ? (
        <Resolution state={state} record={props.record} start={tool} />
      ) : tool === 'contest' ? (
        <Contest state={state} record={props.record} />
      ) : tool === 'silence' || tool === 'goal' ? (
        <NoteTool state={state} record={props.record} goal={tool === 'goal'} />
      ) : tool === 'vote' ? (
        <Vote {...props} />
      ) : tool === 'join' ? (
        <Join {...props} />
      ) : tool === 'rules' ? (
        <Rules state={state} record={props.record} />
      ) : tool === 'duchess' ? (
        <Duchess {...props} />
      ) : tool === 'dusk' ? (
        <>
          <p>{win?.reason ?? 'Finish nominations and put the town to sleep?'}</p>
          <button
            className="primary"
            onClick={() =>
              props.record([
                win ? { type: 'GameEnded', ...win } : { type: 'NightStarted', night: day + 1 },
              ])
            }
          >
            {win ? 'Confirm · ' + win.winner + ' wins' : 'Start night ' + (day + 1)}
          </button>
        </>
      ) : (
        tool && <Visit {...props} kind={tool} />
      )}
    </div>
  );
}
