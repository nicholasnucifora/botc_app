import { useLayoutEffect, useRef, useState } from 'react';
import { getCharacter, NIGHT_SHEET } from '../data/characters';
import { Art, Face, GameHeader } from './People';
import { Icon, Drape } from './Art';
import { players } from './sample';

// A longer, independent sample night. Only Maya's clue has a player handoff.
const cast = [
  ...players.filter((p) => p.woken),
  { name: 'Finn', role: 'fortuneteller' },
  { name: 'Zoe', role: 'undertaker' },
  { name: 'Alex', role: 'butler' },
];
const order = NIGHT_SHEET.otherNight.flatMap((id) => cast.filter((p) => p.role === id));

function Timeline({
  deadMonk,
  current,
  go,
}: {
  deadMonk: boolean;
  current: number;
  go: (role: string) => void;
}) {
  const rail = useRef<HTMLOListElement>(null);
  const [start, setStart] = useState(0);
  function slide(slots: number) {
    const el = rail.current!;
    el.scrollBy({ left: (slots * el.clientWidth) / 5 });
  }
  useLayoutEffect(() => {
    const el = rail.current!;
    function centre() {
      el.scrollLeft = ((current - 2) * el.clientWidth) / 5;
    }
    centre();
    const observer = new ResizeObserver(centre);
    observer.observe(el);
    return () => observer.disconnect();
  }, [current]);
  return (
    <div className="rail">
      <button aria-label="Scroll to earlier wakes" disabled={start === 0} onClick={() => slide(-2)}>
        <Icon name="next" size={17} />
      </button>
      <ol
        ref={rail}
        className="timeline"
        aria-label="Night order"
        onScroll={({ currentTarget: el }) =>
          setStart(Math.round((el.scrollLeft * 5) / el.clientWidth))
        }
      >
        {order.map(({ name, role }, i) => {
          const skipped = deadMonk && role === 'monk';
          return (
            <li
              key={role}
              className={
                skipped
                  ? 'skipped'
                  : i < current
                    ? 'visited'
                    : i === current
                      ? 'current'
                      : 'upcoming'
              }
            >
              <button
                aria-label={
                  name +
                  ' · ' +
                  getCharacter(role).name +
                  (skipped ? ' · Dead, skipped' : i < current ? ' · Completed' : '')
                }
                aria-current={i === current ? 'step' : undefined}
                disabled={skipped}
                onClick={() => go(role)}
              >
                <span className="wake-art">
                  <Face name={name} />
                  {!skipped && i < current && (
                    <span className="done-mark" aria-hidden="true">
                      <Icon name="check" size={13} />
                    </span>
                  )}
                  {skipped && <Drape />}
                </span>
                {name}
              </button>
            </li>
          );
        })}
      </ol>
      <button
        aria-label="Scroll to later wakes"
        disabled={start >= order.length - 5}
        onClick={() => slide(2)}
      >
        <Icon name="next" size={17} />
      </button>
    </div>
  );
}
export function Night({
  wake,
  go,
  answer,
  pick,
  share,
  back,
  info,
  undo,
  rewind,
  layout,
  poisoned,
  deadMonk,
  expanded,
  open,
}: {
  wake: string;
  go: (role: string) => void;
  answer: number | null;
  pick: (n: number) => void;
  share: () => void;
  back: () => void;
  info: () => void;
  rewind: (role: string) => void;
  undo: (() => void) | undefined;
  layout: number;
  poisoned: boolean;
  deadMonk: boolean;
  expanded: boolean;
  open: (v: boolean) => void;
}) {
  const steps = order.filter((p) => !deadMonk || p.role !== 'monk');
  const current = steps.findIndex((p) => p.role === wake);
  const active = steps[current]!;
  const character = getCharacter(active.role);
  const empath = active.role === 'empath';
  const next = steps[current + 1];
  const previous = steps[current - 1];
  const progress = 'Wake ' + (current + 1) + ' of ' + steps.length;
  const track = (
    <div className="night-track">
      <div className="row">
        <span className="eyebrow">{progress}</span>
        <button className="order-toggle" aria-expanded={expanded} onClick={() => open(!expanded)}>
          {expanded ? 'Hide order' : 'Night order'}
          <Icon name="down" size={16} />
        </button>
      </div>
      <Timeline deadMonk={deadMonk} current={order.indexOf(active)} go={go} />
      {layout !== 1 && (
        <div className="progress" aria-hidden="true">
          {steps.map((s, i) => (
            <span key={s.role} className={i < current ? 'past' : i === current ? 'now' : ''} />
          ))}
        </div>
      )}
      {expanded && (
        <section className="order">
          <ol>
            {order.map(({ name, role }, index) => {
              const skipped = deadMonk && role === 'monk';
              const now = role === wake;
              return (
                <li key={role} className={skipped ? 'skip' : ''}>
                  <button
                    disabled={skipped}
                    aria-current={now ? 'step' : undefined}
                    onClick={() => go(role)}
                  >
                    <span className="wake-art">
                      <Art id={role} />
                      {skipped && <Drape />}
                    </span>
                    <span>
                      {getCharacter(role).name}
                      <small>
                        <Face name={name} />
                        {name}
                      </small>
                    </span>
                    <strong>
                      {skipped ? (
                        'Dead · skipped'
                      ) : now ? (
                        'Now'
                      ) : index < order.indexOf(active) ? (
                        <Icon name="check" />
                      ) : role === next?.role ? (
                        'Next'
                      ) : (
                        ''
                      )}
                    </strong>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      )}
    </div>
  );
  const read = (
    <section className="reading">
      <div className="wake">
        <div className="wake-title">
          <Art id={active.role} />
          <div>
            <h2 className="who">
              <Face name={active.name} /> Wake {active.name}
            </h2>
            <span className="wake-character">{character.name}</span>
          </div>
        </div>
        <p>{character.ability}</p>
        {empath && (
          <div className="neighbours">
            {[
              { name: 'Sam', role: 'mayor' },
              { name: 'Theo', role: 'poisoner' },
            ].map(({ name, role }) => (
              <div key={name}>
                <Face name={name} />
                <span>
                  {name}
                  <small className={role === 'mayor' ? 'good' : 'evil'}>
                    <Art id={role} />
                    {getCharacter(role).name}
                  </small>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
      {empath && (
        <>
          {poisoned && (
            <div className="poison">
              <Art id="poisoner" />
              <div>
                <strong>Maya is poisoned</strong>
                <p>The true count is 1, for reference only. You can give 0 or 2 instead.</p>
              </div>
            </div>
          )}
          <div className="row clue">
            <h2 className="rule">Give a number</h2>
            <small>{poisoned ? 'Your choice' : 'Suggested · 1'}</small>
          </div>
          <div className="numbers">
            {[0, 1, 2].map((n) => (
              <button key={n} aria-pressed={answer === n} onClick={() => pick(n)}>
                {n}
              </button>
            ))}
          </div>
          <button className="primary" disabled={answer === null} onClick={share}>
            <Icon name="phone" />
            {answer === null ? 'Choose a number' : 'Show Maya ' + answer}
            <Icon name="arrow" />
          </button>
        </>
      )}
    </section>
  );
  return (
    <div className={'night-layout night-' + layout}>
      <GameHeader
        title="Night 2"
        back={back}
        info={info}
        undo={undo ?? (previous ? () => rewind(previous.role) : undefined)}
      />
      {track}
      {read}
      <div className="wake-nav">
        {next ? (
          <button onClick={() => go(next.role)}>
            Next · {getCharacter(next.role).name}
            <Icon name="arrow" size={17} />
          </button>
        ) : (
          <button onClick={() => go('empath')}>
            Back to Empath <Icon name="arrow" size={17} />
          </button>
        )}
      </div>
    </div>
  );
}
