import { getCharacter } from '../data/characters';
import { formatClock } from '../app/timing';
import { Shroud } from '../ui/components/SeatCircle';
import { Art, Face, Heading } from './People';
import { Icon } from './Art';
import { players } from './sample';

const reminders = [
  {
    name: 'Jade',
    icon: 'poisoner',
    label: 'Poisoned',
    text: 'The Soldier’s protection is off until dusk.',
  },
  { name: 'Felix', icon: 'slayer', label: 'Slayer', text: 'Can still take a shot today.' },
];

export function SeatInfo({
  index,
  privateView,
  spent,
  vote,
}: {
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
        <span>{player.dead ? 'Dead' : 'Alive'}</span>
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
  layout: number;
  tokens: boolean;
  spent: number[];
}) {
  const timer = (
    <div className={layout === 2 ? 'stage-timer' : 'dial'}>
      <Icon name="day" size={24} />
      <h2 className="eyebrow">{nominations ? 'Nominations' : 'Discussion'}</h2>
      {nominations ? (
        <p className="votes">
          <strong>4 votes</strong>to go on the block
        </p>
      ) : (
        <>
          <strong className={seconds <= 60 ? 'time low' : 'time'}>
            {formatClock(seconds * 1000)}
          </strong>
          {layout !== 1 && <small>{running ? 'Time left' : 'Paused'}</small>}
        </>
      )}
      {layout === 1 && !nominations && (
        <button className="dial-start" onClick={pause}>
          <Icon name={running ? 'pause' : 'play'} size={15} />
          {running ? 'Pause' : 'Start'}
        </button>
      )}
    </div>
  );
  const actions = !nominations && (
    <div className="timer-actions">
      <button onClick={() => adjust(-60)}>−1 min</button>
      {layout !== 1 && (
        <button className="play" onClick={pause}>
          <Icon name={running ? 'pause' : 'play'} size={16} />
          {running ? 'Pause' : 'Start'}
        </button>
      )}
      <button onClick={() => adjust(60)}>+1 min</button>
    </div>
  );
  const next = (
    <button className="primary" onClick={switchStage}>
      {nominations ? 'Back to discussion' : 'Open nominations'}
      <Icon name={nominations ? 'back' : 'arrow'} />
    </button>
  );
  const legend = (
    <div className="legend">
      <Shroud />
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
        {layout === 2 ? (
          <div className="dial table-count">
            <strong>8 alive</strong>
            <span>2 dead</span>
            <small>Tap a seat</small>
          </div>
        ) : (
          timer
        )}
        {players.map(({ name, dead, role }, i) => {
          const angle = (2 * Math.PI * i) / players.length;
          const mark = privateView && tokens ? reminders.find((r) => r.name === name) : undefined;
          return (
            <button
              key={name}
              className={'seat' + (dead ? ' dead' : '')}
              style={{
                left: 50 + 41.5 * Math.sin(angle) + '%',
                top: 50 - 41.5 * Math.cos(angle) + '%',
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
              {(!privateView || layout === 3) && <Face name={name} />}
              {privateView &&
                (layout === 3 ? (
                  <span className="seat-role">
                    <Art id={role} />
                  </span>
                ) : (
                  <Art id={role} />
                ))}
              {dead && (
                <>
                  <Shroud />
                  <span className={'vote-dot' + (spent.includes(i) ? ' used' : '')} />
                </>
              )}
              {mark && (
                <span className="seat-mark">
                  <Art id={mark.icon} />
                </span>
              )}
              <span>{name}</span>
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
      <div className="row day-heading">
        <Heading title="Day 2" sub="Trouble Brewing" back={back} />
        <button className="secondary" aria-pressed={privateView} onClick={hide}>
          <Icon name={privateView ? 'hide' : 'eye'} />
          {privateView ? 'Hide' : 'Show'} grimoire
        </button>
      </div>
      <div className="columns live">
        {layout === 2 ? (
          <>
            <div className="controls">
              {timer}
              {actions}
              {next}
            </div>
            {circle}
          </>
        ) : (
          <>
            {circle}
            <div className="controls">
              {layout !== 3 && <h2 className="rule">8 alive · 2 dead</h2>}
              {layout === 3 ? (
                <>
                  <div className="dock">
                    {actions}
                    {next}
                  </div>
                  <h2 className="rule">8 alive · 2 dead</h2>
                </>
              ) : (
                <>
                  {actions}
                  {next}
                </>
              )}
              {notes}
            </div>
          </>
        )}
      </div>
      {layout === 2 && notes}
    </div>
  );
}
