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
  { name: 'Felix', icon: 'slayer', label: 'Shot ready', text: 'Can still take a shot today.' },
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

// Three alternatives to the game's usual split-tail shroud.
function Drape({ layout }: { layout: number }) {
  if (layout === 1) return <Shroud />;
  return (
    <svg className="seat-shroud" viewBox="0 0 40 60" aria-hidden="true">
      {layout === 0 ? (
        <>
          <path d="M2 2h36v42L20 58 2 44Z" />
          <path className="seat-shroud-mark" d="M23 13a12 12 0 1 0 7 19A14 14 0 0 1 23 13Z" />
        </>
      ) : layout === 2 ? (
        <>
          <path d="M4 2h32v55L20 43 4 57Z" />
          <path className="seat-shroud-mark" d="M11 12l18 18m0-18L11 30" />
        </>
      ) : (
        <>
          <path d="M2 2h36v47l-8-5-10 13-10-13-8 5Z" />
          <path className="seat-shroud-mark" d="M20 10l9 14-9 13-9-13Z" />
        </>
      )}
    </svg>
  );
}

function Ornament({ layout }: { layout: number }) {
  return (
    <svg className="engraving" viewBox="0 0 400 400" aria-hidden="true">
      <g transform="translate(200 200)" fill="none" stroke="currentColor">
        {layout === 0 ? (
          <>
            {Array.from({ length: 5 }, (_, i) => (
              <ellipse key={i} rx="150" ry="178" transform={'rotate(' + 36 * i + ')'} />
            ))}
            <circle r="113" strokeDasharray="2 7" strokeWidth="4" />
          </>
        ) : layout === 3 ? (
          <>
            <path
              d="M0-172 49-66 165-53 80 25 102 139 0 82 -102 139 -80 25 -165-53 -49-66Z"
              fill="currentColor"
              fillOpacity=".22"
            />
            {Array.from({ length: 10 }, (_, i) => (
              <path
                key={i}
                transform={'rotate(' + 36 * i + ')'}
                d="M-36-110 0-178 36-110 0-132Z M0-92V-178"
              />
            ))}
          </>
        ) : (
          <>
            {Array.from({ length: 60 }, (_, i) => (
              <path
                key={i}
                transform={'rotate(' + 6 * i + ')'}
                strokeWidth={i % 5 ? 1.5 : 3}
                d={i % 5 ? 'M0-110v4' : 'M0-110v10'}
              />
            ))}
            <circle r="115" />
          </>
        )}
      </g>
    </svg>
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
    <div className="dial">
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
        {layout !== 2 && <Ornament layout={layout} />}
        {timer}
        {players.map(({ name, dead, role }, i) => {
          const angle = (2 * Math.PI * (i + (layout === 3 ? 0.5 : 0))) / players.length;
          const radius = layout === 2 ? 39 : 41;
          const mark = privateView && tokens ? reminders.find((r) => r.name === name) : undefined;
          return (
            <button
              key={name}
              className={'seat' + (dead ? ' dead' : '')}
              style={{
                left: 50 + radius * Math.sin(angle) + '%',
                top: 50 - 42 * Math.cos(angle) + '%',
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
              <span className="seat-name">{name}</span>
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
      <div className="row day-heading">
        <Heading title="Day 2" sub="Trouble Brewing" back={back} />
        <button className="secondary" aria-pressed={privateView} onClick={hide}>
          <Icon name={privateView ? 'hide' : 'eye'} />
          {privateView ? 'Hide' : 'Show'} grimoire
        </button>
      </div>
      <div className="columns live">
        {circle}
        <div className="controls">
          <h2 className="rule">8 alive · 2 dead</h2>
          {actions}
          {next}
          {notes}
        </div>
      </div>
    </div>
  );
}
