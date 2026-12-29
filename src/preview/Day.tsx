import { getCharacter } from '../data/characters';
import { formatClock } from '../app/timing';
import { Art, Face, GameHeader } from './People';
import { Icon, Drape } from './Art';
import { players } from './sample';

const reminders = [
  {
    name: 'Jade',
    icon: 'poisoner',
    label: 'Poisoned',
    text: 'The Soldier’s protection is off until dusk.',
  },
  { name: 'Felix', icon: 'slayer', label: 'Shot ready', text: 'Can still take a shot today.' },
];

export function SeatInfo({
  layout,
  index,
  privateView,
  spent,
  vote,
}: {
  layout: number;
  index: number;
  privateView: boolean;
  spent: boolean;
  vote: () => void;
}) {
  const player = players[index]!;
  const role = getCharacter(player.role);
  const mark = reminders.find((r) => r.name === player.name);
  return (
    <>
      <div className="row seat-summary">
        <Face name={player.name} />
        <strong>{player.name}</strong>
        <span>
          {player.dead && <Drape layout={layout} />}
          {player.dead ? 'Dead' : 'Alive'}
        </span>
      </div>
      {player.dead && (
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
          {mark && (
            <div className="role-note">
              <Art id={mark.icon} />
              <div>
                <strong>{mark.label}</strong>
                <p>{mark.text}</p>
              </div>
            </div>
          )}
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
  layout,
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
  layout: number;
  tokens: boolean;
  spent: number[];
}) {
  const time = formatClock(seconds * 1000);
  const timer = nominations ? (
    <div className="dial">
      <h2 className="eyebrow">Nominations</h2>
      <p className="votes">
        <strong>4 votes</strong>to go on the block
      </p>
    </div>
  ) : (
    <button
      className="dial"
      onClick={pause}
      aria-description={time}
      aria-label={running ? 'Pause discussion' : 'Start discussion'}
    >
      <span className="eyebrow">Discussion</span>
      <strong className={seconds <= 60 ? 'time low' : 'time'}>{time}</strong>
      <small>{running ? 'Tap to pause' : 'Tap to start'}</small>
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
  const legend = !privateView && (
    <div className="legend">
      <strong>8 alive · 2 dead</strong>
      <Drape layout={layout} />
      <span>Dead</span>
      <span className="vote-dot" />
      Vote left
      <span className="vote-dot used" />
      Spent
    </div>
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
        {players.map(({ name, dead, role }, i) => {
          // Seat one is clockwise from Robin, who has a place but no vote.
          const angle = Math.PI + (2 * Math.PI * (i + 1)) / (players.length + 1);
          const radius = 41;
          // Leave space beneath the upper seats for their reminder ribbons.
          const y = 50 - radius * Math.cos(angle);
          const room = Math.max(0, 1 - Math.abs(y - 47) / 26) * 6;
          const mark = privateView && tokens ? reminders.find((r) => r.name === name) : undefined;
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
                mark?.label,
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <span className="medal">
                {privateView ? <Art id={role} /> : <Face name={name} />}
                {dead && (
                  <>
                    <Drape layout={layout} />
                    <span className={'vote-dot' + (spent.includes(i) ? ' used' : '')} />
                  </>
                )}
              </span>
              <span className="seat-name">
                {privateView && layout === 2 && <Face name={name} />}
                {name}
              </span>
              {mark && <span className={'seat-mark ' + mark.icon}>{mark.label}</span>}
            </button>
          );
        })}
      </div>
      {legend}
    </div>
  );
  const notes = privateView ? (
    <section className="card reminders">
      <h3>Things to watch</h3>
      {reminders.map((r) => (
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
    </section>
  ) : (
    <p className="safe">
      <Icon name="hide" size={16} />
      Roles hidden · Safe for the table
    </p>
  );
  return (
    <div className={'day-layout day-' + layout}>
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
          {privateView && notes}
          {actions}
          {next}
          {!privateView && notes}
        </div>
      </div>
    </div>
  );
}
