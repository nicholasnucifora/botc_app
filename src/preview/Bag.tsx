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
  team,
  filter,
  abilities,
  expand,
  problem,
  toggle,
  clear,
  random,
  back,
  layout,
  count,
  query,
  search,
  folds,
  fold,
}: {
  script: Script;
  purpose?: 'prepare' | 'host';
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
  layout: number;
  count: number;
  query: string;
  search: (q: string) => void;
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
    filter(t);
    if (layout === 1)
      area.current?.querySelector('[data-team="' + t + '"]')?.scrollIntoView({ block: 'start' });
  }
  const actions = (
    <div className="row tools">
      <h2 className="rule">
        {[sheetLabels[team], 'All characters', 'Choose teams', 'Find a role'][layout]}
      </h2>
      <button aria-pressed={abilities} onClick={() => expand(!abilities)}>
        <Icon name="book" size={17} />
        {abilities ? 'Hide' : 'Show'} abilities
      </button>
    </div>
  );
  function tokens(options: typeof chars) {
    return (
      <div className={abilities ? 'role-list' : 'tokens'}>
        {options.map((c) => (
          <button key={c.id} aria-pressed={bag.includes(c.id)} onClick={() => toggle(c.id)}>
            <Art id={c.id} />
            <span>
              {c.name}
              {layout === 3 && <small>{sheetLabels[c.team as Team]}</small>}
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
  const found = chars
    .filter((c) =>
      (c.name + ' ' + sheetLabels[c.team as Team])
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
    )
    .sort((a, b) => a.name.localeCompare(b.name));
  const group = (t: Team) => tokens(chars.filter((c) => c.team === t));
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
      {layout !== 2 && (
        <div className="counts">
          {sheetTeams.map((t) =>
            layout === 3 ? (
              <div key={t}>
                {sheetLabels[t]}
                {target(t)}
              </div>
            ) : (
              <button
                key={t}
                aria-pressed={layout === 0 ? team === t : undefined}
                onClick={() => jump(t)}
              >
                <span>
                  {sheetLabels[t]}
                  <Icon name={layout === 1 ? 'down' : 'next'} size={14} />
                </span>
                {target(t)}
              </button>
            ),
          )}
        </div>
      )}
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
      {layout === 2 && picked}
      <div className="bag-work">
        <div>
          {actions}
          {layout === 0 ? (
            group(team)
          ) : layout === 1 ? (
            sheetTeams.map((t) => (
              <section data-team={t} key={t}>
                <h3>
                  {sheetLabels[t]} {target(t)}
                </h3>
                {group(t)}
              </section>
            ))
          ) : layout === 2 ? (
            sheetTeams.map((t) => (
              <section key={t} className="fold">
                <button
                  aria-expanded={folds.includes(t)}
                  onClick={() =>
                    fold(folds.includes(t) ? folds.filter((x) => x !== t) : [...folds, t])
                  }
                >
                  <Art id={chars.find((c) => c.team === t)!.id} />
                  {sheetLabels[t]} {target(t)}
                  <Icon name="down" />
                </button>
                {folds.includes(t) && group(t)}
              </section>
            ))
          ) : (
            <>
              <label className="find">
                <Icon name="search" />
                <input
                  type="search"
                  aria-label="Search all characters"
                  placeholder="Name or team"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
              {found.length ? tokens(found) : <p>No characters found.</p>}
            </>
          )}
        </div>
        {layout !== 2 && picked}
      </div>
    </div>
  );
}
