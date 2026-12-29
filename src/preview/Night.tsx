import { getCharacter, NIGHT_SHEET } from '../data/characters';
import { Art, Face, Heading } from './People';
import { Shroud } from '../ui/components/SeatCircle';
import { Icon } from './Art';
import { players } from './sample';

const order = NIGHT_SHEET.otherNight.flatMap((id) =>
  players.filter((p) => p.woken && p.role === id),
);
export function Night({
  answer,
  pick,
  share,
  back,
  layout,
  poisoned,
  deadMonk,
  expanded,
  open,
}: {
  answer: number | null;
  pick: (n: number) => void;
  share: () => void;
  back: () => void;
  layout: number;
  poisoned: boolean;
  deadMonk: boolean;
  expanded: boolean;
  open: (v: boolean) => void;
}) {
  const steps = order.filter((p) => !deadMonk || p.role !== 'monk');
  const current = steps.findIndex((p) => p.role === 'empath');
  const next = steps[current + 1];
  const progress = 'Wake ' + (current + 1) + ' of ' + steps.length;
  const list = (
    <ol className="card">
      {order.map(({ name, role }, index) => {
        const now = role === 'empath';
        const skipped = role === 'monk' && deadMonk;
        const done = index < order.findIndex((p) => p.role === 'empath');
        return (
          <li
            key={name}
            className={skipped ? 'skip' : done ? 'past' : ''}
            aria-current={now ? 'step' : undefined}
          >
            <div className="wake-art">
              <Art id={role} />
              {skipped && <Shroud />}
            </div>
            <span>
              {getCharacter(role).name}
              <small>
                <Face name={name} />
                {name}
              </small>
            </span>
            {skipped ? (
              <strong>Dead · skipped</strong>
            ) : now ? (
              <strong>Now</strong>
            ) : done ? (
              <span className="complete" aria-label="Complete">
                <Icon name="check" />
              </span>
            ) : (
              <small>Next</small>
            )}
          </li>
        );
      })}
    </ol>
  );
  const track = (
    <section className="order">
      <div className="row">
        <h2 className="rule">Night order</h2>
        <small>{progress}</small>
      </div>
      {list}
    </section>
  );
  const toggle = (
    <button
      className="secondary reveal-order"
      aria-expanded={expanded}
      onClick={({ currentTarget }) => {
        open(!expanded);
        if (!expanded)
          requestAnimationFrame(() => currentTarget.scrollIntoView({ block: 'start' }));
      }}
    >
      <Icon name="night" size={17} />
      {expanded ? 'Hide order' : 'Night order'}
      <small>{progress}</small>
      <Icon name="down" size={17} />
    </button>
  );
  const read = (
    <section className="reading">
      <div className="card wake">
        <div className="wake-title">
          <Art id="empath" />
          <div>
            <h2>Empath</h2>
            <span className="who">
              <Face name="Maya" />
              Wake Maya
            </span>
          </div>
        </div>
        <p>{getCharacter('empath').ability}</p>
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
      </div>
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
    </section>
  );
  return (
    <div className={'night-layout night-' + layout}>
      <Heading title="Night 2" sub="Trouble Brewing" back={back} />
      {layout === 0 ? (
        <div className="columns evening">
          {read}
          {track}
        </div>
      ) : layout === 1 ? (
        <div className="focus-night">
          {read}
          {toggle}
          {expanded && track}
        </div>
      ) : layout === 2 ? (
        <>
          {track}
          {read}
        </>
      ) : (
        <>
          <div className="step-box">
            <div className="row">
              <span className="eyebrow">{progress}</span>
              {next && <small>Next · {getCharacter(next.role).name}</small>}
            </div>
            <div className="progress">
              {steps.map((s, i) => (
                <span key={s.role} className={i < current ? 'past' : i === current ? 'now' : ''} />
              ))}
            </div>
          </div>
          {read}
          {toggle}
          {expanded && track}
        </>
      )}
    </div>
  );
}
