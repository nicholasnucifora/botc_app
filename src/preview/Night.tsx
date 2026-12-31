import { useLayoutEffect, useRef, useState } from 'react';
import { OtherWake, NightBook, type NightControls } from './NightTools';
import { Fortune, SpeakerChoice } from './Fortune';
import { alignmentOf } from '../engine/selectors/players';
import { getCharacter } from '../data/characters';
import { Art, Face, GameHeader } from './People';
import { Icon, Drape } from './Art';
import { order as normalOrder, nightStep, type Situations } from './sample';
import {
  nightReading,
  type FortuneChoice,
  type Pass,
  freshChoice,
  type Speaker,
} from './situations';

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
  choice = freshChoice,
  changeChoice,
  pass,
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
  controls,
}: {
  controls?: NightControls;
  scene?: Situations['night'];
  speaker?: Speaker;
  speak?: (s: Speaker) => void;
  fibbin?: boolean;
  changeFibbin?: () => void;
  choice?: FortuneChoice;
  changeChoice?: (next: FortuneChoice) => void;
  pass?: (p: Pass) => void;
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
  const reading = nightReading(
    scene,
    poisoned,
    speaker,
    fibbin,
    choice.pair,
    choice.speaker,
    deadMonk,
    controls?.log,
  );
  const { check, result, neighbours, hosts, instruction, available, script } = reading;
  const actor = reading.state.players[active.name.toLowerCase()]!;
  const absent = !actor.alive || (actor.characterId !== wake && actor.believedCharacterId !== wake);
  poisoned = result.truth === null && (poisoned || reading.impaired);
  const picked = wake === 'fortuneteller' && !!check;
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
          <h2 className="who">
            {picked ? 'Tell' : 'Wake'} {active.name}
          </h2>
          <Art id={active.role} />
          <span className="wake-character">{character.name}</span>
        </div>
        {!picked && <p>{character.ability}</p>}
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
      {absent ? (
        <p>
          Skip this wake. {active.name} {actor.alive ? 'changed characters.' : 'is dead.'}
        </p>
      ) : (
        <>
          {controls && !empath && wake !== 'fortuneteller' && (
            <OtherWake
              key={wake}
              reading={reading}
              controls={controls}
              role={wake}
              name={active.name}
              advance={() => go(next?.role ?? 'empath')}
            />
          )}
          {wake === 'fortuneteller' && pass && changeChoice && (
            <Fortune reading={reading} choice={choice} change={changeChoice} pass={pass} />
          )}
          {empath && (
            <>
              {hosts && speak && (
                <SpeakerChoice
                  name="Maya"
                  hosts={hosts}
                  speaker={speaker}
                  speak={speak}
                  instruction={instruction}
                />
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
                        : result.reference == null
                          ? 'Choose what to show.'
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
                <>
                  {available && (
                    <div className="situation-note">
                      <strong>
                        <Art id="fibbin" />
                        Fibbin · Once per game
                      </strong>
                      <p>
                        You may give one good player a false clue.{' '}
                        {fibbin
                          ? 'Choose an incorrect number for Maya.'
                          : 'Using it here spends it for the whole group.'}
                      </p>
                      <button className="secondary" aria-pressed={fibbin} onClick={changeFibbin}>
                        {fibbin ? 'Cancel Fibbin' : 'Use Fibbin'}
                      </button>
                    </div>
                  )}
                  <div className="situation-note">
                    <strong>
                      <Art id="deusexfiasco" />
                      Deus ex Fiasco
                    </strong>
                    <p>
                      At least once this game, make a mistake, correct it and tell everyone you
                      corrected it. Keep private clues private.
                    </p>
                  </div>
                </>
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
                      Manual override. Maya’s usual answer is {result.truth}.
                    </p>
                  )}
                  <button className="primary" disabled={!allowed} onClick={share}>
                    {!allowed ? 'Choose a number' : 'Show Maya ' + answer}
                  </button>
                </>
              )}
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
      {reading.state.result ? (
        <div className="situation-note">
          <strong>{reading.state.result.winner === 'good' ? 'Good wins' : 'Evil wins'}</strong>
          <p>{reading.state.result.reason}</p>
        </div>
      ) : (
        <>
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
          {controls && <NightBook reading={reading} controls={controls} />}
        </>
      )}
    </div>
  );
}
