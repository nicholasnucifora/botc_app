import { useLayoutEffect, useRef, useState } from 'react';
import { alignmentOf } from '../engine/selectors/players';
import { getCharacter } from '../data/characters';
import { Art, Face, GameHeader } from './People';
import { Icon, Drape } from './Art';
import { order as normalOrder, nightStep, type Situations } from './sample';
import { nightReading, type Speaker } from './situations';

function Timeline({
  order,
  deadMonk,
  current,
  go,
}: {
  deadMonk: boolean;
  order: typeof normalOrder;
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
  scene = 'current',
  speaker = null,
  speak,
  fibbin = false,
  changeFibbin,
  wake,
  go,
  answer,
  pick,
  share,
  back,
  info,
  undo,
  rewind,
  poisoned,
  deadMonk,
}: {
  scene?: Situations['night'];
  speaker?: Speaker;
  speak?: (s: Speaker) => void;
  fibbin?: boolean;
  changeFibbin?: () => void;
  wake: string;
  go: (role: string) => void;
  answer: number | null;
  pick: (n: number) => void;
  share: () => void;
  back: () => void;
  info: () => void;
  rewind: (role: string) => void;
  undo: (() => void) | undefined;
  poisoned: boolean;
  deadMonk: boolean;
}) {
  const {
    steps,
    timeline: order,
    current,
    active,
    previous,
    next,
  } = nightStep(wake, deadMonk, scene);
  const { check, result, neighbours, hosts, instruction, available, script } = nightReading(
    scene,
    poisoned,
    speaker,
    fibbin,
  );
  const waiting = hosts && !instruction;
  const forbidden = result.avoid ?? [];
  const options = result.options;
  const unrestricted = result.truth === null;
  const override = (n: number) =>
    !unrestricted && n !== result.truth && !options.some((o) => o.value === n);
  const allowed = answer !== null && !forbidden.includes(answer) && !waiting;
  const character = getCharacter(active.role);
  const empath = active.role === 'empath';
  const progress = 'Wake ' + (current + 1) + ' of ' + steps.length;
  const track = (
    <div className="night-track">
      <div
        className="progress"
        role="progressbar"
        aria-label="Night progress"
        aria-valuetext={progress}
        aria-valuenow={current + 1}
        aria-valuemin={1}
        aria-valuemax={steps.length}
      >
        {steps.map((s, i) => (
          <span key={s.role} className={i < current ? 'past' : i === current ? 'now' : ''} />
        ))}
      </div>
      <Timeline order={order} deadMonk={deadMonk} current={order.indexOf(active)} go={go} />
    </div>
  );
  const read = (
    <section className="reading">
      <div className="wake">
        <div className="wake-title">
          <Face name={active.name} />
          <h2 className="who">Wake {active.name}</h2>
          <Art id={active.role} />
          <span className="wake-character">{character.name}</span>
        </div>
        <p>{character.ability}</p>
        {empath && (
          <div className="neighbours">
            {neighbours.map((player) => {
              const { name, characterId: role } = player;
              return (
                <div key={name}>
                  <Face name={name} />
                  <span>
                    {name}
                    <small className={alignmentOf(player) === 'good' ? 'good' : 'evil'}>
                      <Art id={role!} />
                      {getCharacter(role!).name}
                    </small>
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
      {wake === 'fortuneteller' && scene === 'fortune' && (
        <div className="situation-note">
          <strong>Finn’s choice</strong>
          <div className="neighbours">
            {['Maya', 'Sam'].map((name) => (
              <div key={name}>
                <Face name={name} />
                <span>
                  {name}
                  <small>{name === 'Sam' ? 'Red herring' : 'Empath'}</small>
                </span>
              </div>
            ))}
          </div>
          <p>{check.summary}</p>
          {check.yesNo?.truth != null && (
            <p className="answer-key">Show Finn · {check.yesNo.truth ? 'Yes' : 'No'}</p>
          )}
        </div>
      )}
      {empath && (
        <>
          {hosts && (
            <div className="situation-note">
              <strong>Knaves · Who did Maya choose?</strong>
              <div className="speaker">
                {(['first', 'second'] as const).map((id) => (
                  <button key={id} aria-pressed={speaker === id} onClick={() => speak?.(id)}>
                    <Face name={hosts[id].name} />
                    {hosts[id].name}
                  </button>
                ))}
              </div>
              {instruction && (
                <p>
                  {instruction.person.name} · {instruction.note}
                </p>
              )}
            </div>
          )}
          {(scene === 'drunk' || poisoned || forbidden.length > 0) && (
            <div className="poison">
              <Art
                id={
                  scene === 'drunk'
                    ? 'drunk'
                    : poisoned
                      ? 'poisoner'
                      : fibbin
                        ? 'fibbin'
                        : instruction?.rule === 'lie'
                          ? 'knaves'
                          : 'vortox'
                }
              />
              <div>
                <strong>
                  {scene === 'drunk'
                    ? 'Maya is the Drunk'
                    : poisoned
                      ? 'Maya is poisoned'
                      : fibbin
                        ? 'Fibbin · Give false information'
                        : instruction?.rule === 'lie'
                          ? 'Knaves · Give false information'
                          : 'Vortox · Give false information'}
                </strong>
                {scene === 'drunk' && <p>She thinks she’s the Empath. Wake her as usual.</p>}
                <p>
                  {forbidden.length
                    ? 'Do not give ' + result.reference + '. Choose a false number.'
                    : 'The true count is ' + result.reference + ', for reference only.'}{' '}
                  {poisoned &&
                    forbidden.length > 0 &&
                    'The Vortox still requires false information.'}
                </p>
              </div>
            </div>
          )}
          {options.length > 0 && (
            <div className="situation-note">
              <strong>Registration · Your choice</strong>
              {options.map((o) => (
                <p key={o.value}>
                  {o.value} · {o.reason}
                </p>
              ))}
            </div>
          )}
          {scene === 'fibbin' && (
            <div className="situation-note">
              {available && (
                <button className="secondary" aria-pressed={fibbin} onClick={changeFibbin}>
                  {fibbin ? 'Cancel Fibbin' : 'Use Fibbin · Once per game'}
                </button>
              )}
              {!fibbin && (
                <details>
                  <summary>Deus ex Fiasco</summary>At least once, make a mistake, correct it and
                  tell the group you corrected it. Keep private clues private.
                </details>
              )}
            </div>
          )}
          {!waiting && (
            <>
              {' '}
              <div className="row clue">
                <h2 className="rule">Give a number</h2>
                <small>
                  {forbidden.length
                    ? 'Must be false'
                    : unrestricted || options.length
                      ? 'Your choice'
                      : 'Required · ' + result.truth}
                </small>
              </div>
              <div className="numbers">
                {[0, 1, 2].map((n) => (
                  <button
                    key={n}
                    disabled={forbidden.includes(n)}
                    className={override(n) ? 'alternative' : undefined}
                    aria-description={override(n) ? 'Manual override' : undefined}
                    aria-pressed={answer === n}
                    onClick={() => pick(n)}
                  >
                    {n}
                  </button>
                ))}
              </div>
              {answer !== null && override(answer) && (
                <p className="override" role="status">
                  Manual override. Maya has one evil neighbour, Theo.
                </p>
              )}
              <button className="primary" disabled={!allowed} onClick={share}>
                {!allowed ? 'Choose a number' : 'Show Maya ' + answer}
              </button>
            </>
          )}
        </>
      )}
    </section>
  );
  return (
    <div className="night-layout">
      <GameHeader
        title="Night 2"
        script={script.name}
        back={back}
        info={info}
        undo={undo ?? (previous ? () => rewind(previous.role) : undefined)}
      />
      {track}
      {read}
      <div className="wake-nav">
        {next ? (
          <button
            className="secondary"
            aria-description={'Next · ' + getCharacter(next.role).name}
            onClick={() => go(next.role)}
          >
            Skip
          </button>
        ) : (
          <button className="secondary" onClick={() => go('empath')}>
            Back to Empath
          </button>
        )}
      </div>
    </div>
  );
}
