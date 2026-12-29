import { useRef } from 'react';
import type { Script } from '../data/scripts';
import { getCharacter } from '../data/characters';
import { bagCountGuide, bagCounts } from '../engine/setup/counts';
import { sheetLabels, sheetTeams } from '../engine/setup/sheets';
import { Icon } from './Art';
import { Art, Heading } from './People';

export type Team = (typeof sheetTeams)[number];

export function Bag({
  script,
  purpose,
  bag,
  abilities,
  expand,
  problem,
  toggle,
  clear,
  random,
  back,
  layout,
  count,
  folds,
  fold,
}: {
  script: Script;
  purpose?: 'prepare' | 'host';
  bag: string[];
  abilities: boolean;
  expand: (v: boolean) => void;
  problem: string;
  toggle: (id: string) => void;
  clear: () => void;
  random: () => void;
  back: () => void;
  layout: number;
  count: number;
  folds: Team[];
  fold: (teams: Team[]) => void;
}) {
  const counts = bagCounts(bag);
  const guide = bagCountGuide(script, count, bag, [], counts);
  const chars = script.characterIds.map(getCharacter);
  const area = useRef<HTMLDivElement>(null);
  function target(t: Team) {
    const wanted = guide?.expected?.[t];
    return (
      <strong className={wanted !== undefined && counts[t] > wanted ? 'evil' : ''}>
        {counts[t]} <span>/ {wanted ?? '–'}</span>
      </strong>
    );
  }
  function jump(t: Team) {
    fold(folds.filter((x) => x !== t));
    requestAnimationFrame(() =>
      area.current?.querySelector('[data-team="' + t + '"]')?.scrollIntoView({ block: 'start' }),
    );
  }
  function tokens(options: typeof chars) {
    return (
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
    );
  }
  const picked = (
    <div className="card picked">
      <div className="row">
        <strong>
          In the bag · {bag.length} / {count}
        </strong>
        <button onClick={clear} disabled={!bag.length}>
          Clear bag
        </button>
      </div>
      {bag.length ? (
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
        <p>Pick characters or tap Random.</p>
      )}
    </div>
  );
  return (
    <div className={'bag-layout bag-' + layout} ref={area}>
      <div className="row bag-heading">
        <Heading
          title={
            purpose === 'prepare'
              ? 'Prepare a bag'
              : purpose === 'host'
                ? 'Game setup'
                : 'Build a bag'
          }
          sub={script.name + ' · ' + count + ' players'}
          back={back}
        />
        <button className="primary" onClick={random}>
          <Icon name="shuffle" />
          Random
        </button>
      </div>
      <div className="counts">
        {sheetTeams.map((t) => (
          <button key={t} onClick={() => jump(t)}>
            <span>
              {sheetLabels[t]}
              <Icon name="down" size={14} />
            </span>
            {target(t)}
          </button>
        ))}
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
      <div className="bag-work">
        <div>
          <div className="row tools">
            <button onClick={() => fold(folds.length ? [] : [...sheetTeams])}>
              {folds.length ? 'Expand all' : 'Collapse all'}
            </button>
            <button aria-pressed={abilities} onClick={() => expand(!abilities)}>
              <Icon name="book" size={17} />
              {abilities ? 'Hide' : 'Show'} abilities
            </button>
          </div>
          {sheetTeams.map((t) => {
            const closed = folds.includes(t);
            return (
              <section key={t} data-team={t}>
                <h3>
                  <button
                    aria-expanded={!closed}
                    onClick={() => fold(closed ? folds.filter((x) => x !== t) : [...folds, t])}
                  >
                    {sheetLabels[t]}
                    <span />
                    {target(t)}
                    <Icon name="down" size={17} />
                  </button>
                </h3>
                {!closed && tokens(chars.filter((c) => c.team === t))}
              </section>
            );
          })}
        </div>
        {picked}
      </div>
    </div>
  );
}
