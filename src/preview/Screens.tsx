import { getCharacter, NIGHT_SHEET } from '../data/characters';
import { TROUBLE_BREWING, SECTS_AND_VIOLETS, BAD_MOON_RISING, type Script } from '../data/scripts';
import { bagCountGuide, bagCounts } from '../engine/setup/counts';
import { sheetLabels, sheetTeams } from '../engine/setup/sheets';
import { formatClock } from '../app/timing';
import { Avatar } from '../ui/components/Avatar';
import { CharacterToken } from '../ui/components/CharacterToken';
import { Clock, Icon } from './Art';
import { players } from './sample';

function Art({ id }: { id: string }) {
  return (
    <span className="art" aria-hidden="true">
      <CharacterToken character={getCharacter(id)} tight size="100%" />
    </span>
  );
}
function Face({ name }: { name: string }) {
  return (
    <span className={'face hue-' + (name.charCodeAt(0) % 5)} aria-hidden="true">
      <Avatar name={name} size={40} />
    </span>
  );
}
function Heading({ title, sub, back }: { title: string; sub: string; back: () => void }) {
  return (
    <div className="heading">
      <button className="back" aria-label="Back to Home" onClick={back}>
        <Icon name="back" />
      </button>
      <div>
        <h1>{title}</h1>
        <p>{sub}</p>
      </div>
    </div>
  );
}
const editions = [
  { script: TROUBLE_BREWING, icon: 'imp' },
  { script: BAD_MOON_RISING, icon: 'zombuul' },
  { script: SECTS_AND_VIOLETS, icon: 'vortox' },
];
export function Home({ open, resume }: { open: (s: Script) => void; resume: () => void }) {
  return (
    <>
      <div className="mast">
        <Clock />
        <h1>Storyteller</h1>
        <span>
          <Icon name="pin" size={16} />
          Ravenswood House
        </span>
      </div>
      <section className="hero">
        <div className="eyebrow">
          <i />
          In progress
        </div>
        <h2>Trouble Brewing</h2>
        <p>
          Day 2 <b>·</b> Discussion{' '}
          <span>
            <b>·</b> 10 players
          </span>
        </p>
        <button className="primary" onClick={resume}>
          Resume game <Icon name="arrow" />
        </button>
      </section>
      <div className="columns home">
        <section>
          <h2 className="rule">New game</h2>
          <div className="card editions">
            {editions.map(({ script, icon }) => (
              <button key={script.id} onClick={() => open(script)}>
                <Art id={icon} />
                <span>
                  <strong>{script.name}</strong>
                  <small>{script.characterIds.length} characters</small>
                </span>
                <Icon name="next" />
              </button>
            ))}
          </div>
        </section>
        <section>
          <h2 className="rule">Tonight</h2>
          <div className="card attendance">
            <div className="host">
              <Face name="Robin" />
              <div>
                <small>Storyteller</small>
                <strong>Robin</strong>
              </div>
              <span>
                <Icon name="people" size={17} />
                10 players
              </span>
            </div>
            <div className="roster">
              {players.map(({ name }) => (
                <div key={name}>
                  <Face name={name} />
                  {name}
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
export type Team = (typeof sheetTeams)[number];

export function Bag({
  script,
  bag,
  team,
  filter,
  abilities,
  expand,
  problem,
  toggle,
  clear,
  random,
  back,
}: {
  script: Script;
  bag: string[];
  team: Team;
  filter: (t: Team) => void;
  abilities: boolean;
  expand: (v: boolean) => void;
  problem: string;
  toggle: (id: string) => void;
  clear: () => void;
  random: () => void;
  back: () => void;
}) {
  const counts = bagCounts(bag);
  const guide = bagCountGuide(script, players.length, bag, [], counts);
  const options = script.characterIds.map(getCharacter).filter((c) => c.team === team);
  return (
    <>
      <div className="row bag-heading">
        <Heading title="Build a bag" sub={script.name + ' · 10 players'} back={back} />
        <button className="primary" onClick={random}>
          <Icon name="shuffle" />
          Random
        </button>
      </div>
      <div className="counts">
        {sheetTeams.map((t) => {
          const target = guide?.expected?.[t];
          const excess = target !== undefined && counts[t] > target;
          return (
            <button
              key={t}
              aria-pressed={team === t}
              className={excess ? 'excess' : ''}
              onClick={() => filter(t)}
            >
              {sheetLabels[t]}
              <strong>
                {counts[t]} <span>/ {target ?? '–'}</span>
              </strong>
            </button>
          );
        })}
      </div>
      {guide?.changes.map((c) => (
        <p className="note" key={c.id}>
          {c.name} ·{' '}
          {c.delta === null
            ? 'Outsider count varies'
            : (c.delta > 0 ? '+' : '') + c.delta + ' Outsiders'}
        </p>
      ))}
      {problem && (
        <p role="alert" className="note">
          {problem}
        </p>
      )}
      <div className="row tools">
        <h2 className="rule">{sheetLabels[team]}</h2>
        <button aria-pressed={abilities} onClick={() => expand(!abilities)}>
          <Icon name="book" size={17} />
          {abilities ? 'Hide' : 'Show'} abilities
        </button>
      </div>
      <div className={abilities ? 'role-list' : 'tokens'}>
        {options.map((c) => (
          <button key={c.id} aria-pressed={bag.includes(c.id)} onClick={() => toggle(c.id)}>
            <Art id={c.id} />
            <span>
              {c.name}
              {abilities && <small>{c.ability}</small>}
            </span>
            {bag.includes(c.id) && (
              <i>
                <Icon name="check" size={13} />
              </i>
            )}
          </button>
        ))}
      </div>
      <div className="card picked">
        <div className="row">
          <strong>In the bag · {bag.length}</strong>
          <button onClick={clear} disabled={!bag.length}>
            Clear bag
          </button>
        </div>
        {bag.length > 0 ? (
          <div className="picked-roles">
            {bag.map((id) => (
              <button
                key={id}
                onClick={() => toggle(id)}
                aria-label={'Remove ' + getCharacter(id).name}
              >
                <Art id={id} />
              </button>
            ))}
          </div>
        ) : (
          <p>Pick characters above or tap Random.</p>
        )}
      </div>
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
}: {
  privateView: boolean;
  person: number | null;
  focus: (n: number | null) => void;
  nominations: boolean;
  seconds: number;
  running: boolean;
  adjust: (n: number) => void;
  pause: () => void;
  hide: () => void;
  switchStage: () => void;
  back: () => void;
}) {
  const selected = person === null ? null : players[person];
  return (
    <>
      <div className="row day-heading">
        <Heading title="Day 2" sub="Trouble Brewing" back={back} />
        <button className="secondary" aria-pressed={privateView} onClick={hide}>
          <Icon name={privateView ? 'hide' : 'eye'} />
          {privateView ? 'Hide' : 'Show'} grimoire
        </button>
      </div>
      <div className="columns live">
        <div className="circle">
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
                <small>{running ? 'Time left' : 'Paused'}</small>
              </>
            )}
          </div>
          {players.map(({ name, dead, role }, i) => {
            const angle = (2 * Math.PI * i) / players.length;
            return (
              <button
                key={name}
                className={'seat' + (dead ? ' dead' : '')}
                style={{
                  left: 50 + 41.5 * Math.sin(angle) + '%',
                  top: 50 - 41.5 * Math.cos(angle) + '%',
                }}
                onClick={() => focus(person === i ? null : i)}
                aria-pressed={person === i}
                aria-label={[
                  name,
                  dead ? 'dead' : 'alive',
                  privateView ? getCharacter(role).name : '',
                ].join(' ')}
              >
                {privateView ? <Art id={role} /> : <Face name={name} />}
                {dead && <i aria-hidden="true">†</i>}
                <span>{name}</span>
              </button>
            );
          })}
        </div>
        <div className="controls">
          <h2 className="rule">8 alive · 2 dead</h2>
          {!nominations && (
            <div className="timer-actions">
              <button onClick={() => adjust(-60)}>−1 min</button>
              <button onClick={pause}>
                <Icon name={running ? 'pause' : 'play'} size={16} />
                {running ? 'Pause' : 'Start'}
              </button>
              <button onClick={() => adjust(60)}>+1 min</button>
            </div>
          )}
          <button className="primary" onClick={switchStage}>
            {nominations ? 'Back to discussion' : 'Open nominations'}
            <Icon name={nominations ? 'back' : 'arrow'} />
          </button>
          {selected && (
            <section className="card person">
              <div className="row">
                <Face name={selected.name} />
                <strong>{selected.name}</strong>
                <small>{selected.dead ? 'Dead · Vote available' : 'Alive'}</small>
              </div>
              {privateView && (
                <p>
                  <strong>{getCharacter(selected.role).name}</strong> ·{' '}
                  {getCharacter(selected.role).ability}
                </p>
              )}
            </section>
          )}
          {privateView ? (
            <section className="card reminders">
              <h3>Things to watch</h3>
              <div>
                <Art id="slayer" />
                <p>
                  <strong>Felix · Slayer</strong>Can still take a shot today.
                </p>
              </div>
              <div>
                <Art id="poisoner" />
                <p>
                  <strong>Jade · Poisoned</strong>The Soldier’s protection is off until dusk.
                </p>
              </div>
            </section>
          ) : (
            <p className="safe">
              <Icon name="hide" size={16} />
              Roles hidden · Safe for the table
            </p>
          )}
        </div>
      </div>
    </>
  );
}

const nightOrder = NIGHT_SHEET.otherNight.flatMap((id) =>
  players.filter((p) => p.woken && p.role === id),
);
export function Night({
  answer,
  pick,
  share,
  back,
}: {
  answer: number;
  pick: (n: number) => void;
  share: () => void;
  back: () => void;
}) {
  return (
    <>
      <Heading title="Night 2" sub="Trouble Brewing" back={back} />
      <div className="columns evening">
        <section>
          <div className="card wake">
            <div className="wake-title">
              <Art id="empath" />
              <div>
                <span className="eyebrow">Wake Maya</span>
                <h2>Empath</h2>
              </div>
            </div>
            <p>{getCharacter('empath').ability}</p>
            <div className="neighbours">
              <div>
                <Face name="Sam" />
                <span>
                  Sam<small className="good">Mayor</small>
                </span>
              </div>
              <div>
                <Face name="Theo" />
                <span>
                  Theo<small className="evil">Poisoner</small>
                </span>
              </div>
            </div>
          </div>
          <div className="row clue">
            <h2 className="rule">Give a number</h2>
            <small>Suggested · 1</small>
          </div>
          <div className="numbers">
            {[0, 1, 2].map((n) => (
              <button key={n} aria-pressed={answer === n} onClick={() => pick(n)}>
                {n}
              </button>
            ))}
          </div>
          <button className="primary" onClick={share}>
            <Icon name="phone" />
            Show Maya {answer}
            <Icon name="arrow" />
          </button>
        </section>
        <section className="order">
          <h2 className="rule">Night order</h2>
          <ol className="card">
            {nightOrder.map(({ name, role }) => (
              <li key={name} aria-current={role === 'empath' ? 'step' : undefined}>
                <Art id={role} />
                <span>
                  {getCharacter(role).name}
                  <small>{name}</small>
                </span>
                {role === 'empath' ? <strong>Now</strong> : <Icon name="check" />}
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
