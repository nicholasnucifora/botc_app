import { voteTargets } from '../engine/day/votes';
import { getCharacter } from '../data/characters';
import { formatClock } from '../app/timing';
import { Art, Face, GameHeader } from './People';
import { Icon, Drape } from './Art';
import { useState, useEffect } from 'react';
import { deadVoteChange, workingVoudon } from '../engine/day/nominations';
import { dayActors, dayIsOver } from '../engine/day/actions';
import type { ActionStart } from '../ui/screens/day/dayActions';
import { Panel } from './Controls';
import { DayActions, DayTool, Resolution, type Table, type RecordEvents } from './DayActions';
import type { NightControls } from './NightTools';
import type { NoteAct } from '../engine/day/notices';

import { wins, type NotePart } from '../engine/day/note';
import type { GameState } from '../engine/model/state';

function draw(parts: readonly NotePart[], state: GameState): React.ReactNode {
  return parts.map((part, i) => {
    if (typeof part === 'string') return part;
    if ('em' in part)
      return (
        <strong
          key={i}
          className={'impact ' + part.tone + (part.em.includes(wins('good')) ? ' good-win' : '')}
        >
          {draw(part.em, state)}
        </strong>
      );
    if ('character' in part)
      return (
        <span key={i} className="inline-role">
          <Art id={part.character} />
          {getCharacter(part.character).name}
        </span>
      );
    const name = state.players[part.player]?.name ?? '?';
    return (
      <b className="note-person" key={i}>
        <Face name={name} />
        {name}
      </b>
    );
  });
}

export function SeatInfo({
  index,
  privateView,
  table,
  record,
}: {
  index: number;
  privateView: boolean;
  table: Table;
  record: RecordEvents;
}) {
  const { seats, marks, state } = table;
  const [action, begin] = useState<ActionStart | null>(null);
  const player = seats[index]!;
  const vote = deadVoteChange(state, player.id);
  const spent = table.spent.includes(index);
  const role = getCharacter(player.role);
  const actors = dayActors(state);
  if (privateView && action)
    return (
      <div className="tool-content">
        <Resolution start={action} state={state} record={record} />
        <button className="secondary" onClick={() => begin(null)}>
          Back to seat
        </button>
      </div>
    );
  const personal = marks.filter((r) => r.name === player.name);
  return (
    <>
      <div className="row seat-summary">
        <Face name={player.name} />
        <strong>{player.name}</strong>
        <span>
          {player.dead && <Drape />}
          {player.dead ? 'Dead' : 'Alive'}
        </span>
      </div>
      {player.dead && workingVoudon(state) && (
        <p>Voting does not spend a token while the Voudon is active.</p>
      )}
      {vote && (
        <button className="secondary vote-change" onClick={() => record([vote])}>
          <span className={'vote-dot' + (spent ? ' used' : '')} />
          {spent ? 'Vote spent · Restore' : 'Vote available · Use'}
        </button>
      )}
      {privateView ? (
        <>
          <div className="role-note">
            <Art id={role.id} />
            <div>
              <strong>{role.name}</strong>
              <p>{role.ability}</p>
            </div>
          </div>
          {!state.result && state.phase.kind === 'day' && (
            <div className="tool-grid">
              {state.nominationsOpen && actors.virgins.some((p) => p.id === player.id) && (
                <button onClick={() => begin({ kind: 'virgin', actorId: player.id })}>
                  Virgin nominated
                </button>
              )}
              {actors.slayers.some((p) => p.id === player.id) && (
                <button onClick={() => begin({ kind: 'slayer', actorId: player.id })}>
                  Slayer shot
                </button>
              )}
              {state.nominationsOpen &&
                !dayIsOver(state) &&
                getCharacter(player.role).team !== 'traveller' && (
                  <button onClick={() => begin({ kind: 'execute', playerId: player.id })}>
                    Execute {player.name}
                  </button>
                )}
              {!player.dead && (
                <button onClick={() => begin({ kind: 'death', playerId: player.id })}>
                  Record death
                </button>
              )}
              <button onClick={() => begin({ kind: 'leave', playerId: player.id })}>
                Leaving the game
              </button>
            </div>
          )}
          {personal.map((mark) => (
            <div key={mark.key} className="role-note">
              <Art id={mark.icon} />
              <div>
                <strong>{mark.label}</strong>
                <p>{mark.text}</p>
              </div>
            </div>
          ))}
        </>
      ) : (
        <p className="safe">
          <Icon name="hide" size={16} />
          Roles hidden · Safe for the table
        </p>
      )}
    </>
  );
}

function SpeechClock() {
  const [stage, switchTo] = useState('');
  const [seconds, set] = useState(60);
  useEffect(() => {
    if (!stage) return;
    const timer = setInterval(() => set((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(timer);
  }, [stage]);
  const start = (name: string) => {
    switchTo(name);
    set(60);
  };
  if (!stage)
    return (
      <button className="speech-start" onClick={() => start('Accusation')}>
        Timed nomination
      </button>
    );
  return (
    <section className="situation-note">
      <div className="row">
        <strong>
          {stage} · {formatClock(seconds * 1000)}
        </strong>
        <button className="speech-start" onClick={() => start('')}>
          Close
        </button>
      </div>
      <div className="tool-grid">
        <button onClick={() => set(seconds + 30)}>+30 sec</button>
        <button onClick={() => start(stage === 'Accusation' ? 'Defence' : '')}>
          {stage === 'Accusation' ? 'Defence' : 'Done'}
        </button>
      </div>
    </section>
  );
}
export function Day({
  privateView,
  person,
  focus,
  nominations,
  seconds,
  high,
  setHigh,
  usedButcher,
  useTurn,
  running,
  adjust,
  pause,
  hide,
  switchStage,
  back,
  info,
  undo,
  table,
  record,
  width,
  light,
  elapsed = 0,
  restore,
  tokens,
  layout = 3,
  share,
}: {
  privateView: boolean;
  person: number | null;
  focus: (n: number) => void;
  nominations: boolean;
  seconds: number;
  high?: number | null | undefined;
  setHigh?: (value: number | null) => void;
  usedButcher?: boolean;
  useTurn?: () => void;
  running: boolean;
  adjust: (n: number) => void;
  pause: () => void;
  hide: () => void;
  switchStage: () => void;
  back: () => void;
  info: () => void;
  undo: (() => void) | undefined;
  layout?: number;
  share: NightControls['share'];
  table: Table;
  record: RecordEvents;
  width: number;
  light: boolean;
  elapsed?: number;
  restore?: () => void;
  tokens: boolean;
}) {
  const {
    state,
    marks,
    seats,
    rules,
    notices,
    targets: initialTargets,
    block,
    returning,
    butcher,
    silence,
    spent,
  } = table;

  const [editing, edit] = useState<'clock' | 'votes' | null>(null);
  const [draft, write] = useState('');
  const [timeDraft, changeTime] = useState(seconds);
  const targets =
    high === undefined
      ? initialTargets
      : voteTargets(state, high === null ? null : { nomineeId: null, votes: high });
  const minimum = voteTargets(state, null)?.needed ?? 1;
  const validHigh = /^\d{1,3}$/.test(draft) && Number(draft) >= minimum;
  const [expanded, more] = useState(false);
  const [shownRule, inspect] = useState<string | null>(null);
  const [action, begin] = useState<NoteAct | null>(null);
  const extra = notices
    .filter((n) => !usedButcher || n.icon !== 'butcher')
    .filter((n) => n.icon !== 'poisoner')
    .sort(
      (a, b) =>
        Number(b.act?.kind === 'virgin') - Number(a.act?.kind === 'virgin') ||
        Number(!!b.act) - Number(!!a.act),
    );
  const poisoned = marks.filter((m) => m.icon === 'poisoner');
  const lead = extra.slice(0, Math.max(0, 3 - poisoned.length));
  const remaining = extra.length - lead.length;
  const time = formatClock(seconds * 1000);
  const waiting = elapsed < silence;
  const cue = silence ? (waiting ? 'Veterans listen' : 'Everyone may speak') : '';
  const countdown = waiting ? ' · ' + formatClock((silence - elapsed) * 1000) : '';
  const justFinished = silence > 0 && !waiting && elapsed < silence + 5 && running;
  const execution = state.executions.filter((e) => e.day === table.day).at(-1);
  const executed = execution ? state.players[execution.playerId]?.name : null;
  const timer =
    state.result || state.phase.kind !== 'day' ? (
      <div className="dial">
        <h2 className="eyebrow">{state.result ? 'Game over' : 'Dusk'}</h2>
      </div>
    ) : nominations ? (
      <div className="dial nomination-dial">
        <button
          aria-label="Edit nomination timer"
          onClick={() => {
            changeTime(Math.max(seconds, 0));
            edit('clock');
          }}
        >
          Nominations <Icon name="edit" size={11} />
        </button>
        <button
          className="round-time"
          aria-label={running ? 'Pause nominations' : 'Start nominations'}
          onClick={pause}
        >
          {time} <small aria-hidden="true">{running ? 'Ⅱ' : '▶'}</small>
        </button>
        {!targets ? (
          <span className="votes">Voudon</span>
        ) : executed && (!butcher || usedButcher) ? (
          <span>Executed · {executed}</span>
        ) : (
          <button
            className="round-target"
            aria-label="Edit highest vote total"
            onClick={() => {
              write(String((high === undefined ? block?.votes : high) ?? ''));
              edit('votes');
            }}
          >
            <strong>
              {targets.needed} {targets.tie ? 'to lead' : 'votes'}
            </strong>
            <span>{targets.tie ? targets.tie + ' to tie' : 'to go on the block'}</span>
          </button>
        )}
      </div>
    ) : (
      <button
        className="dial"
        onClick={pause}
        aria-description={cue ? time + ' · ' + cue + countdown : time}
        aria-label={running ? 'Pause discussion' : 'Start discussion'}
      >
        {cue ? (
          <span className={'buddhist' + (waiting ? ' wait' : '')}>
            <span role="status">{cue}</span>
            {countdown}
          </span>
        ) : (
          <span className="eyebrow">Discussion</span>
        )}
        <strong className={seconds <= 60 ? 'time low' : 'time'}>{time}</strong>
        {justFinished ? (
          <small className="cue-now">2 minutes up</small>
        ) : (
          <small>{running ? 'Tap to pause' : 'Tap to start'}</small>
        )}
      </button>
    );
  const actions = !state.result && state.phase.kind === 'day' && !privateView && !nominations && (
    <div className="timer-actions">
      <button onClick={() => adjust(-60)}>−1 min</button>
      <button onClick={() => adjust(60)}>+1 min</button>
    </div>
  );
  const next = !nominations && (
    <button className="primary" onClick={switchStage}>
      Open nominations
      <Icon name="arrow" />
    </button>
  );
  const crowded = seats.length > 10;
  // Leave space beside the top pair even on the public circle, so that
  // seat positions never give away which players have private reminders.
  const middle = seats.length / 2;
  const circle = (
    <div className="table">
      <div
        className="circle"
        data-crowded={crowded || undefined}
        data-full={seats.length >= 13 || undefined}
      >
        {timer}
        <div className="story-seat" role="img" aria-label="Robin, the Storyteller">
          <span className="medal">
            <Face name="Robin" />
            <Icon name="book" size={16} />
          </span>
          <span className="seat-name">Robin</span>
          <small>Storyteller</small>
        </div>
        {seats.map(({ name, dead, role }, i) => {
          // Seat one is clockwise from Robin, who has a place but no vote.
          const angle = Math.PI + (2 * Math.PI * (i + 1)) / (seats.length + 1);
          const radius = 41;
          const side = Math.sin(angle);
          const distance = Math.abs(i + 0.5 - middle);
          const nudge = crowded && distance === 1.5 ? Math.sign(side) * 3 : 0;
          // Leave space beneath the upper seats for their reminder ribbons.
          const y = 50 - radius * Math.cos(angle);
          const room = crowded ? 0 : Math.max(0, 1 - Math.abs(y - 47) / 26) * 6;
          const personal = privateView && tokens ? marks.filter((r) => r.name === name) : [];
          const mark = personal[0];
          return (
            <button
              key={name}
              className={'seat' + (dead ? ' dead' : '')}
              style={{
                left: 50 + radius * side + nudge + '%',
                top: y + room + '%',
              }}
              onClick={() => focus(i)}
              aria-pressed={person === i}
              aria-haspopup="dialog"
              aria-label={[
                name,
                dead ? 'dead' : 'alive',
                dead ? (spent.includes(i) ? 'vote spent' : 'vote available') : '',
                privateView ? getCharacter(role).name : '',
                ...personal.map((r) => r.label),
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <span className="medal">
                {privateView ? <Art id={role} /> : <Face name={name} />}
                {dead && (
                  <>
                    <Drape />
                    <span className={'vote-dot' + (spent.includes(i) ? ' used' : '')} />
                  </>
                )}
              </span>
              <span className="seat-name">{name}</span>
              {mark && (
                <span
                  className={'seat-mark ' + mark.icon}
                  data-status={mark.label.toLowerCase()}
                  data-poison={/poison/i.test(mark.label) || undefined}
                >
                  {personal.length > 1
                    ? mark.label.split(' ')[0] + ' +' + (personal.length - 1)
                    : mark.label}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
  const notes = privateView ? (
    extra.length + poisoned.length === 0 ? null : (
      <section className="reminders">
        <h3>Things to watch{remaining > 0 ? ' · ' + (poisoned.length + extra.length) : ''}</h3>
        {poisoned.map((r) => (
          <div key={r.name}>
            <Art id={r.icon} />
            <p>
              <strong>
                {r.name} · {r.label}
              </strong>
              {r.text}
            </p>
          </div>
        ))}
        {(expanded ? extra : lead).map(({ icon, act, parts, mark }, i) => {
          return (
            <div key={icon + i}>
              <Art id={icon} />
              <div>
                <p>{draw(parts, state)}</p>
                {act && (
                  <button className="note-action" onClick={() => begin(act)}>
                    {act.label}
                    <Icon name="arrow" size={16} />
                  </button>
                )}
                {mark && (
                  <button
                    className="note-mark"
                    onClick={() => record(mark.events(() => crypto.randomUUID()))}
                  >
                    {mark.label}
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {remaining > 0 && (
          <button className="more-notes" aria-expanded={expanded} onClick={() => more(!expanded)}>
            {expanded ? 'Show fewer reminders' : 'Show ' + remaining + ' more reminders'}
            <Icon name="down" size={15} />
          </button>
        )}
      </section>
    )
  ) : (
    <p className="safe">
      <Icon name="hide" size={16} />
      Roles hidden · Safe for the table
    </p>
  );
  return (
    <div className="day-layout day-3" data-style={layout}>
      <GameHeader title={'Day ' + table.day} script={table.script.name} {...{ back, info, undo }} />
      <div className="row day-heading">
        <h2 className="rule">{privateView ? 'Grimoire' : 'Town Square'}</h2>
        <button className="secondary" aria-pressed={privateView} onClick={hide}>
          <Icon name={privateView ? 'hide' : 'eye'} />
          {privateView ? 'Hide' : 'Show'} grimoire
        </button>
      </div>
      <div className="columns live">
        {circle}
        <div className="controls">
          {nominations && !targets && (
            <p className="public-cue">
              Only the Voudon and dead players vote. No tokens needed. A tie means no execution.
            </p>
          )}
          {nominations && high === undefined && block && !block.nomineeId && (
            <p className="public-cue">Tie · Nobody is on the block.</p>
          )}
          {privateView && !state.result && state.phase.kind === 'day' && rules.length > 0 && (
            <details className="rule-tray" open>
              <summary>
                Fabled &amp; Loric · {rules.length}
                <Icon name="down" size={16} />
              </summary>
              <div>
                {rules.map((id) => (
                  <button
                    key={id}
                    aria-label={getCharacter(id).name}
                    aria-pressed={shownRule === id}
                    onClick={() => inspect(shownRule === id ? null : id)}
                  >
                    <Art id={id} />
                  </button>
                ))}
              </div>
              {shownRule && rules.includes(shownRule) && (
                <p>
                  <strong>{getCharacter(shownRule).name} · </strong>
                  {getCharacter(shownRule).ability}
                </p>
              )}
            </details>
          )}
          {privateView && !state.result && state.phase.kind === 'day' && returning.length > 0 && (
            <div className="situation-note">
              <strong>Ferryman · Final three</strong>
              {returning.some((name) => spent.includes(seats.findIndex((p) => p.name === name))) ? (
                <>
                  <p>
                    If this is the final day, announce that{' '}
                    {returning
                      .filter((name) => spent.includes(seats.findIndex((p) => p.name === name)))
                      .join(', ')}{' '}
                    regain their votes.
                  </p>
                  <button className="secondary" onClick={restore}>
                    Return spent tokens
                  </button>
                </>
              ) : (
                <p>Dead vote tokens returned.</p>
              )}
            </div>
          )}
          {privateView && !state.result && state.phase.kind === 'day' && notes}
          {privateView &&
            !state.result &&
            state.phase.kind === 'day' &&
            butcher &&
            !usedButcher && (
              <div className="situation-note">
                <strong>{butcher} · Butcher</strong>
                <p>
                  Did {butcher} nominate after {executed}’s execution? If it passed, use Butcher
                  execution below.
                </p>
                <button className="secondary" onClick={useTurn}>
                  No second execution
                </button>
              </div>
            )}
          {editing && nominations && (
            <Panel
              width={width}
              light={light}
              title={editing === 'clock' ? 'Nomination timer' : 'Highest vote total'}
              done={() => edit(null)}
              closeLabel="Cancel"
            >
              <div className="tool-content">
                {editing === 'clock' ? (
                  <>
                    <div className="round-editor">
                      <button
                        disabled={timeDraft <= 30}
                        onClick={() => changeTime(Math.max(30, timeDraft - 30))}
                      >
                        −30 sec
                      </button>
                      <strong>{formatClock(timeDraft * 1000)}</strong>
                      <button onClick={() => changeTime(timeDraft + 30)}>+30 sec</button>
                    </div>
                    <button
                      className="primary"
                      disabled={timeDraft < 1}
                      onClick={() => {
                        adjust(timeDraft - seconds);
                        edit(null);
                      }}
                    >
                      Set time
                    </button>
                  </>
                ) : (
                  <>
                    <label className="high-input">
                      Votes on the block
                      <input
                        autoFocus
                        inputMode="numeric"
                        type="number"
                        min={minimum}
                        max={999}
                        placeholder={String(minimum)}
                        value={draft}
                        onChange={(e) => write(e.target.value)}
                      />
                    </label>
                    <p>
                      {validHigh
                        ? draft +
                          ' to tie · ' +
                          voteTargets(state, { nomineeId: null, votes: Number(draft) })!.needed +
                          ' to lead'
                        : 'At least ' + minimum + ' votes to go on the block.'}
                    </p>
                    <button
                      className="primary"
                      disabled={!validHigh}
                      onClick={() => {
                        setHigh?.(Number(draft));
                        edit(null);
                      }}
                    >
                      Set highest vote
                    </button>
                    <button
                      className="secondary"
                      onClick={() => {
                        setHigh?.(null);
                        edit(null);
                      }}
                    >
                      Clear highest vote
                    </button>
                  </>
                )}
              </div>
            </Panel>
          )}
          {privateView && action && (
            <Panel
              width={width}
              light={light}
              title={action.label}
              done={() => begin(null)}
              closeLabel="Cancel"
            >
              <DayTool
                tool={action.kind === 'duchess' ? 'duchess' : action}
                table={table}
                share={share}
                privateView
                record={(events) => {
                  begin(null);
                  record(events);
                }}
              />
            </Panel>
          )}
          {actions}
          {nominations && !state.result && state.phase.kind === 'day' && <SpeechClock />}
          <DayActions
            usedButcher={!!usedButcher}
            key={String(privateView) + String(nominations)}
            {...{ table, privateView, record, width, light, share }}
          />
          {!state.result && state.phase.kind === 'day' && next}
          {!privateView && notes}
        </div>
      </div>
    </div>
  );
}
