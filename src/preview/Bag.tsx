import { useRef } from 'react';
import type { Script } from '../data/scripts';
import { getCharacter } from '../data/characters';
import { bagCountGuide, bagCounts, legalTeamCounts, sameCounts } from '../engine/setup/counts';
import { sheetLabels, sheetTeams } from '../engine/setup/sheets';
import { Icon } from './Art';
import { Art, Heading } from './People';

import { Sheet } from './Sheet';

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
    const section = area.current?.querySelector<HTMLElement>('[data-team="' + t + '"]');
    if (!section) return;
    section.querySelector('h3')?.focus({ preventScroll: true });
    section.scrollIntoView({ block: 'start' });
    // Even when we're already at the bottom, identify the group that was requested.
    const heading = section.querySelector('.team-rule');
    heading?.getAnimations().forEach((animation) => animation.cancel());
    heading?.animate(
      [
        { backgroundColor: 'var(--highlight)' },
        { backgroundColor: 'var(--highlight)', offset: 0.55 },
        { backgroundColor: 'transparent' },
      ],
      { duration: 1250 },
    );
  }
  // Group like the sheet without changing the saved selection or Random's pinned picks.
  const inSheetOrder = sheetTeams.flatMap((team) =>
    bag
      .filter((id) => getCharacter(id).team === team)
      .sort((a, b) => script.characterIds.indexOf(a) - script.characterIds.indexOf(b)),
  );
  const picked = (
    <div className="picked">
      <div className="bag-actions">
        <strong>
          In the bag{' '}
          <small>
            {bag.length} / {count}
          </small>
        </strong>
        <button className="clear-bag" aria-haspopup="dialog" onClick={clear} disabled={!bag.length}>
          Clear bag
        </button>
        <button className="primary" disabled={!bag.length} onClick={() => save(draft)}>
          {draft ? 'Save draft' : 'Save bag'}
        </button>
      </div>
      {bag.length ? (
        <div className="picked-roles">
          {inSheetOrder.map((id) => (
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
          <button
            key={t}
            title={'Jump to ' + sheetLabels[t]}
            aria-description={'Jump to ' + sheetLabels[t]}
            onClick={() => jump(t)}
          >
            <span>
              {sheetLabels[t]}
              <Icon name="jump" size={14} />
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
      <Sheet
        script={script}
        change={expand}
        abilities={abilities}
        selection={{ bag, toggle, target }}
      />
      {picked}
      <small className="sample-note">Preview only · Clears on refresh</small>
    </div>
  );
}
