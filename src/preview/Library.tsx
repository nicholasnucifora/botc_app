import { useState } from 'react';
import { HoldButton } from '../ui/components/HoldButton';
import { Face, Art } from './People';
import { Icon } from './Art';
import { Panel } from './Controls';
import { makers, readyFor, type Saved } from './bagExamples';
import type { Script } from '../data/scripts';

export function Library({
  script,
  sizes,
  host,
  saved,
  count,
  coming,
  close,
  light,
  width,
  create,
  reopen,
}: {
  script: Script;
  sizes: number[];
  host: boolean;
  saved: Saved[];
  count: number;
  coming: string[];
  close: () => void;
  light: boolean;
  width: number;
  create: (n: number, maker: string) => void;
  reopen: (index: number) => void;
}) {
  const [name, choose] = useState<string | null>(null);
  const [confirmed, confirm] = useState(false);
  const [selected, select] = useState<number | null>(null);
  const list = saved
    .map((b, index) => ({ b, index }))
    .filter(({ b }) => !b.inUse && b.script.id === script.id);
  const ready = list.filter(({ b }) => b.count === count && !b.draft);
  const own = list.filter(({ b }) => b.maker === name);
  const available = sizes.filter((n) => readyFor(saved, script, n).length > 0);
  const bag = selected !== null ? saved[selected] : null;
  return (
    <Panel title={script.name} closeLabel="Close" width={width} light={light} done={close}>
      <div className="sample-library">
        {host ? (
          <>
            <h3>Use a prepared bag for {count}?</h3>
            {ready.map(({ b, index }, i) => (
              <button
                key={index}
                className="library-line"
                aria-pressed={index === selected}
                onClick={() => select(index)}
              >
                <Face name={b.maker} />
                <span>
                  {b.maker} · Bag {i + 1}
                </span>
                <Icon name="bag" />
              </button>
            ))}
            {bag && selected !== null && (
              <>
                <p>
                  {coming.includes(bag.maker)
                    ? bag.maker + ' is playing and already knows the roles in this bag. '
                    : ''}
                  Only the Storyteller should open the bag in setup.
                </p>
                <HoldButton
                  key={selected}
                  label={'Use ' + bag.maker + '’s bag'}
                  onComplete={() => reopen(selected)}
                />
              </>
            )}
            <button className="secondary" onClick={() => create(count, 'Robin')}>
              No, build a new bag
            </button>
          </>
        ) : !confirmed || !name ? (
          <>
            {available.length > 0 && (
              <section>
                <h3>Ready by player count</h3>
                {available.map((n) => (
                  <div className="size-line" key={n}>
                    <strong>{n} players</strong>
                    {readyFor(saved, script, n).map((m) => (
                      <span key={m.name}>
                        <Face name={m.name} />
                        {m.name}
                        {m.total > 1 ? ' ×' + m.total : ''}
                      </span>
                    ))}
                  </div>
                ))}
              </section>
            )}
            <h3>Who are you?</h3>
            <div className="speaker">
              {makers.map((person) => (
                <button key={person} onClick={() => choose(person)} aria-pressed={name === person}>
                  <Face name={person} />
                  {person}
                </button>
              ))}
            </div>
            {name && (
              <>
                <p>Open only your own bags. Seeing the characters could spoil a game.</p>
                <HoldButton key={name} label={'I’m ' + name} onComplete={() => confirm(true)} />
              </>
            )}
          </>
        ) : (
          <>
            <div className="row">
              <h3>{name}’s bags</h3>
              <button
                className="switch-maker"
                onClick={() => {
                  confirm(false);
                  choose(null);
                }}
              >
                Switch person
              </button>
            </div>
            {own.length ? (
              own.map(({ b, index }) => (
                <button className="library-line" key={index} onClick={() => reopen(index)}>
                  <span>
                    <strong>
                      {b.count} players · {b.draft ? 'Draft' : 'Ready'}
                    </strong>
                    <span className="library-tokens">
                      {b.bag.map((id, i) => (
                        <Art id={id} key={id + i} />
                      ))}
                    </span>
                  </span>
                  <Icon name="next" />
                </button>
              ))
            ) : (
              <p>No bags for this script yet.</p>
            )}
            <h3>Prepare a new bag</h3>
            <div className="sample-sizes">
              {sizes.map((n) => (
                <button className="secondary" key={n} onClick={() => create(n, name)}>
                  {n}
                </button>
              ))}
            </div>
          </>
        )}
        <small>Sample bags only · Changes clear on refresh</small>
      </div>
    </Panel>
  );
}
