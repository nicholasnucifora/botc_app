import { useRef } from 'react';
import type { Script } from '../data/scripts';
import { getCharacter } from '../data/characters';
import { bagCountGuide, bagCounts, legalTeamCounts, sameCounts } from '../engine/setup/counts';
import { sheetLabels, sheetTeams } from '../engine/setup/sheets';
import { Icon } from './Art';
import { Art, Heading } from './People';

import { Abilities, Sheet } from './Sheet';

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
  save,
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
  save: (draft: boolean) => void;
}) {
  const counts = bagCounts(bag);
  const guide = bagCountGuide(script, count, bag, [], counts);
  const draft = !legalTeamCounts(count, bag, [], script).some((plan) => sameCounts(plan, counts));
  const area = useRef<HTMLDivElement>(null);
  function target(t: (typeof sheetTeams)[number]) {
    const wanted = guide?.expected?.[t];
    return (
      <strong className={wanted !== undefined && counts[t] > wanted ? 'evil' : ''}>
        {counts[t]} <span>/ {wanted ?? '–'}</span>
      </strong>
    );
  }
  function jump(t: (typeof sheetTeams)[number]) {
    area.current?.querySelector('[data-team="' + t + '"]')?.scrollIntoView({ block: 'start' });
  }
  const picked = (
    <div className="picked">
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
      <div className="row tools">
        <span>
          {bag.length} of {count} selected
        </span>
        <Abilities show={abilities} change={expand} />
      </div>
      <Sheet script={script} abilities={abilities} selection={{ bag, toggle, target }} />
      {picked}
      <div className="save-bar">
        <small>Preview only · Clears on refresh</small>
        <button className="primary" disabled={!bag.length} onClick={() => save(draft)}>
          <Icon name="bag" size={18} />
          {draft ? 'Save draft' : 'Save bag'}
        </button>
      </div>
    </div>
  );
}
