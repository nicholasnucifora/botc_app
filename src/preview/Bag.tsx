import { useRef } from 'react';
import type { Script } from '../data/scripts';
import { getCharacter } from '../data/characters';
import { bagCountGuide, bagCounts, changeOutsiderChoice } from '../engine/setup/counts';
import { sheetLabels, sheetTeams } from '../engine/setup/sheets';
import { Icon } from './Art';
import { Art, Heading } from './People';

import { canCopy, popeBluff } from '../engine/setup/pope';
import { stormChoices } from '../engine/characters/storyteller/stormCatcher';
import { Sheet } from './Sheet';
import { bagAdvice } from '../engine/setup/bagAdvice';
import {
  bagHasBluffs,
  bluffChoices,
  fortuneTellerIn,
  redHerringChoices,
  pickRedHerring,
  preparedBagProblem,
  noBluffsReason,
} from '../engine/setup/preparedBags';
import { contents, drunkChoices, emptyDetails, type Details } from './bagExamples';

export function Bag({
  script,
  purpose,
  details = emptyDetails,
  changeDetails,
  maker,
  bag,
  abilities,
  expand,
  problem,
  toggle,
  clear,
  random,
  back,
  count,
  save,
}: {
  script: Script;
  purpose?: 'prepare' | 'host';
  details?: Details;
  changeDetails?: (v: Partial<Details>) => void;
  maker?: string;
  bag: string[];
  abilities: boolean;
  expand: (v: boolean) => void;
  problem: string;
  toggle: (id: string, delta?: 1 | -1) => void;
  clear: () => void;
  random: () => void;
  back: () => void;
  count: number;
  save: (draft: boolean) => void;
}) {
  const counts = bagCounts(bag);
  const extra = details.storytellerCharacters;
  const guide = bagCountGuide(script, count, bag, extra, counts, details.outsiderChoices);
  const review = contents({ count, bag, details });
  const issue = preparedBagProblem(script, review);
  const draft = !!issue;
  const tips = bagAdvice(script, review);
  function choices(
    title: string,
    options: string[],
    selected: string[],
    pick: (id: string) => void,
    limit = 1,
    random = false,
  ) {
    return (
      <details className="bag-option" key={title}>
        <summary>
          <span>{title}</span>
          {selected.map((id) => (
            <Art key={id} id={id} />
          ))}
          <small>
            {selected.length} / {limit}
          </small>
          <Icon name="down" size={15} />
        </summary>
        <div className="option-tokens">
          {random && (
            <button disabled={!options.length} onClick={() => pick(pickRedHerring(options)!)}>
              <Icon name="shuffle" />
              Random
            </button>
          )}
          {options.map((id) => (
            <button
              key={id}
              aria-pressed={selected.includes(id)}
              onClick={() => pick(id)}
              disabled={limit > 1 && selected.length === limit && !selected.includes(id)}
            >
              <Art id={id} />
              {getCharacter(id).name}
              {title === 'Demon bluffs' && popeBluff(bag, id, extra) && <small>Duplicate</small>}
            </button>
          ))}
        </div>
      </details>
    );
  }
  const area = useRef<HTMLDivElement>(null);
  function target(t: (typeof sheetTeams)[number]) {
    const wanted = guide?.expected?.[t];
    return (
      <strong className={wanted !== undefined && counts[t] > wanted ? 'evil' : ''}>
        {counts[t]} <span>/ {wanted ?? '–'}</span>
        {guide && wanted !== undefined && wanted !== guide.base[t] && (
          <em>
            {wanted > guide.base[t] ? '+' : ''}
            {wanted - guide.base[t]}
          </em>
        )}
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
      <strong>
        In the bag{' '}
        <small>
          {bag.length} / {count}
        </small>
      </strong>
      <div className="picked-roles">
        {!bag.length && <p>Pick characters or tap Random.</p>}
        {inSheetOrder.map((id, i) => (
          <button
            key={id + i}
            onClick={() => toggle(id)}
            aria-label={'Remove ' + getCharacter(id).name}
          >
            <Art id={id} />
          </button>
        ))}
        <div className="bag-actions">
          <button
            className="clear-bag"
            aria-haspopup="dialog"
            onClick={clear}
            disabled={!bag.length}
          >
            Clear bag
          </button>
          <button className="primary" disabled={!bag.length} onClick={() => save(draft)}>
            {purpose === 'host' ? 'Keep setup' : draft ? 'Save draft' : 'Save bag'}
          </button>
        </div>
      </div>
    </div>
  );
  return (
    <div className="bag-layout" ref={area}>
      <div className="row bag-heading">
        <Heading
          title={
            purpose === 'prepare'
              ? 'Prepare a bag'
              : purpose === 'host'
                ? 'Game setup'
                : 'Build a bag'
          }
          sub={script.name + ' · ' + count + ' players' + (maker ? ' · ' + maker : '')}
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
        <div className="change-note" key={c.id}>
          <Art id={c.id} />
          <span>
            <strong>{c.name}</strong> ·{' '}
            {c.delta === null
              ? 'Outsider count varies'
              : c.delta === 0
                ? 'Standard count'
                : (c.delta > 0 ? '+' : '') + c.delta + ' Outsiders'}
          </span>
          {c.options && (
            <div>
              {c.options.map((o) => (
                <button
                  key={o.delta}
                  disabled={!!o.reason}
                  aria-pressed={c.selected === o.delta}
                  onClick={() =>
                    changeDetails?.({
                      outsiderChoices: changeOutsiderChoice(details.outsiderChoices, c.id, o.delta),
                    })
                  }
                >
                  {o.delta > 0 ? '+' : ''}
                  {o.delta}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
      {tips.length > 0 && (
        <details className="bag-tips">
          <summary>Bag tips · {tips[0]!.title}</summary>
          {tips.map((t) => (
            <p key={t.title}>
              <strong>{t.title}</strong> {t.why}
            </p>
          ))}
        </details>
      )}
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
      {changeDetails && (
        <section className="bag-options">
          {extra.length > 0 && (
            <details className="bag-option">
              <summary>
                <span>Fabled &amp; Loric</span>
                {extra.map((id) => (
                  <Art key={id} id={id} />
                ))}
                <Icon name="down" size={15} />
              </summary>
              {extra.map((id) => (
                <p key={id}>
                  <strong>{getCharacter(id).name}</strong> · {getCharacter(id).ability}
                </p>
              ))}
            </details>
          )}
          {extra.includes('pope') && (
            <details className="bag-option" open>
              <summary>
                <span>Pope · Copies</span>
                <Icon name="down" size={15} />
              </summary>
              <div className="option-tokens">
                {[...new Set(inSheetOrder)]
                  .filter((id) => canCopy(id, extra))
                  .map((id) => (
                    <button
                      key={id}
                      aria-label={'Add a copy of ' + getCharacter(id).name}
                      onClick={() => toggle(id, 1)}
                    >
                      <Art id={id} />
                      {getCharacter(id).name} · {bag.filter((c) => c === id).length} +
                    </button>
                  ))}
              </div>
              <small>Tap a token in the bag to remove one copy.</small>
            </details>
          )}
          {extra.includes('stormcatcher') &&
            choices(
              'Storm Catcher',
              stormChoices(script),
              details.stormCatcher ? [details.stormCatcher] : [],
              (id) => changeDetails({ stormCatcher: id }),
            )}
          {bag.includes('drunk') &&
            choices(
              'Drunk thinks they are',
              drunkChoices(script, bag, details),
              details.drunkBelieves ? [details.drunkBelieves] : [],
              (id) => changeDetails({ drunkBelieves: id }),
            )}
          {fortuneTellerIn(bag, details.drunkBelieves) &&
            choices(
              'Red herring',
              redHerringChoices(bag),
              details.redHerring ? [details.redHerring] : [],
              (id) => changeDetails({ redHerring: id }),
              1,
              true,
            )}
          {bagHasBluffs(count, extra) ? (
            choices(
              'Demon bluffs',
              bluffChoices(script, bag, extra),
              details.bluffs,
              (id) =>
                changeDetails({
                  bluffs: details.bluffs.includes(id)
                    ? details.bluffs.filter((b) => b !== id)
                    : [...details.bluffs, id],
                }),
              3,
            )
          ) : (
            <p className="subtle">{noBluffsReason(extra)}</p>
          )}
          {issue && <p className="check-note">{issue}</p>}
        </section>
      )}
      {picked}
      <small className="sample-note">Preview only · Clears on refresh</small>
    </div>
  );
}
