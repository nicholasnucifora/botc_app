import { getCharacter } from '../data/characters';
import { formatClock } from '../app/timing';
import { Art, Face, GameHeader } from './People';
import { Icon, Drape } from './Art';
import { useMemo, useState } from 'react';
import { type Situations } from './sample';
import { dayTable } from './situations';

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
  spent,
  vote,
  nominations = false,
  scene = 'current',
}: {
  nominations?: boolean;
  scene?: Situations['day'];
  index: number;
  privateView: boolean;
  spent: boolean;
  vote: () => void;
}) {
  const { seats, marks } = dayTable(scene, nominations);
  const player = seats[index]!;
  const role = getCharacter(player.role);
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
      {player.dead && scene === 'voudon' && (
        <p>Voting does not spend a token while the Voudon is active.</p>
      )}
      {player.dead && scene !== 'voudon' && (
        <button className="secondary vote-change" onClick={vote}>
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
          {personal.map((mark) => (
            <div key={mark.icon} className="role-note">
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

export function Day({
  privateView,
  person,
  focus,
  nominations,
  seconds,
  running,
  adjust,
  pause,
  hide,
  switchStage,
  back,
  info,
  undo,
  scene = 'current',
  elapsed = 0,
  restore,
  tokens,
  spent,
}: {
  privateView: boolean;
  person: number | null;
  focus: (n: number) => void;
  nominations: boolean;
  seconds: number;
  running: boolean;
  adjust: (n: number) => void;
  pause: () => void;
  hide: () => void;
  switchStage: () => void;
  back: () => void;
  info: () => void;
  undo: (() => void) | undefined;
  layout?: number;
  scene?: Situations['day'];
  elapsed?: number;
  restore?: () => void;
  tokens: boolean;
  spent: number[];
}) {
  const { state, marks, seats, rules, notices, targets, block, returning, butcher, silence } =
    useMemo(() => dayTable(scene, nominations), [scene, nominations]);
  const [expanded, more] = useState(false);
  const [shownRule, inspect] = useState<string | null>(null);
  const extra = notices.filter((n) => n.icon !== 'poisoner');
  const poisoned = marks.filter((m) => m.icon === 'poisoner');
  const lead = extra.slice(0, 3 - poisoned.length);
  const remaining = extra.length - lead.length;
  const time = formatClock(seconds * 1000);
  const waiting = elapsed < silence;
  const cue = silence ? (waiting ? 'Veterans listen' : 'Everyone may speak') : '';
  const countdown = waiting ? ' · ' + formatClock((silence - elapsed) * 1000) : '';
  const justFinished = silence > 0 && !waiting && elapsed < silence + 5 && running;
  const timer = nominations ? (
    <div className="dial">
      <h2 className="eyebrow">Nominations</h2>
      <p className="votes">
        {butcher ? (
          <>
            <strong>Executed</strong>Isla
          </>
        ) : !targets ? (
          <>
            <strong>Voudon</strong>Dead players + Voudon
          </>
        ) : block ? (
          <>
            <strong>Tied at {block.votes}</strong>
            {targets.needed} to lead
          </>
        ) : (
          <>
            <strong>{targets.needed} votes</strong>to go on the block
          </>
        )}
      </p>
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
  const actions = !privateView && !nominations && (
    <div className="timer-actions">
      <button onClick={() => adjust(-60)}>−1 min</button>
      <button onClick={() => adjust(60)}>+1 min</button>
    </div>
  );
  const next = (
    <button className="primary" onClick={switchStage}>
      {nominations ? 'Back to discussion' : 'Open nominations'}
      <Icon name={nominations ? 'back' : 'arrow'} />
    </button>
  );
  const circle = (
    <div className="table">
      <div className="circle">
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
          // Leave space beneath the upper seats for their reminder ribbons.
          const y = 50 - radius * Math.cos(angle);
          const room = Math.max(0, 1 - Math.abs(y - 47) / 26) * 6;
          const personal = privateView && tokens ? marks.filter((r) => r.name === name) : [];
          const mark = personal[0];
          return (
            <button
              key={name}
              className={'seat' + (dead ? ' dead' : '')}
              style={{
                left: 50 + radius * Math.sin(angle) + '%',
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
                <span className={'seat-mark ' + mark.icon}>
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
        {(expanded ? extra : lead).map((n, i) => (
          <div key={n.icon + i}>
            <Art id={n.icon} />
            <p>{draw(n.parts, state)}</p>
          </div>
        ))}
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
    <div className="day-layout day-3">
      <GameHeader title="Day 2" {...{ back, info, undo }} />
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
          {nominations && block && (
            <p className="public-cue">Theo and Sam tied. Nobody is on the block.</p>
          )}
          {privateView && rules.length > 0 && (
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
              {shownRule && (
                <p>
                  <strong>{getCharacter(shownRule).name} · </strong>
                  {getCharacter(shownRule).ability}
                </p>
              )}
            </details>
          )}
          {privateView && returning.length > 0 && (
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
          {privateView && notes}
          {privateView && butcher && (
            <div className="situation-note">
              <strong>{butcher} · Butcher</strong>
              <p>
                Did {butcher} nominate after Isla’s execution? Check for a second vote before ending
                the day.
              </p>
            </div>
          )}
          {actions}
          {next}
          {!privateView && notes}
        </div>
      </div>
    </div>
  );
}
