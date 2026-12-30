import { useRef } from 'react';
import type { Script } from '../data/scripts';
import { getCharacter } from '../data/characters';
import { bagCountGuide, bagCounts, changeOutsiderChoice } from '../engine/setup/counts';
import { sheetLabels, sheetTeams } from '../engine/setup/sheets';
import { Icon } from './Art';
import { Art, Heading } from './People';

import { canCopy, popeBluff } from '../engine/setup/pope';
import { stormChoices } from '../engine/characters/storyteller/stormCatcher';
import { Sheet, TokenChoice } from './Sheet';
import { storytellerGroups } from '../engine/setup/storytellerChoices';
import { publicJinxes } from '../engine/setup/jinxes';
import { GUIDE_GROUPS } from '../data/guide/characters';
import { repeated } from '../engine/setup/pope';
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
      <section className="bag-choice" aria-label={title}>
        <div className="team-rule">
          <h3>
            {title}{' '}
            <strong>
              {selected.length} / {limit}
            </strong>
          </h3>
        </div>
        <div className={abilities ? 'role-list' : 'tokens'}>
          {random && (
            <button disabled={!options.length} onClick={() => pick(pickRedHerring(options)!)}>
              <Icon name="shuffle" />
              Random
            </button>
          )}
          {options.map((id) => (
            <TokenChoice
              key={id}
              id={id}
              abilities={abilities}
              selected={selected.includes(id)}
              disabled={limit > 1 && selected.length >= limit && !selected.includes(id)}
              onClick={() => pick(id)}
              {...(title === 'Demon bluffs' && popeBluff(bag, id, extra)
                ? { note: 'Duplicate' }
                : {})}
            />
          ))}
        </div>
      </section>
    );
  }
  const travellers = details.travellers ?? [];
  const jinxes = publicJinxes(script);
  const toggleExtra = (ids: string[], id: string) =>
    ids.includes(id) ? ids.filter((v) => v !== id) : [...ids, id];
  const optional = (title: string, ids: string[], body: React.ReactNode) => (
    <details className="optional-rules">
      <summary>
        <span>{title}</span>
        {ids.slice(0, 3).map((id) => (
          <Art key={id} id={id} />
        ))}
        <small>{ids.length ? ids.length + ' selected' : 'Optional'}</small>
        <Icon name="down" size={16} />
      </summary>
      {body}
    </details>
  );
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
        <section className="sheet selectable bag-options">
          {extra.includes('pope') && (
            <section className="bag-choice">
              <div className="team-rule">
                <h3>Pope · Copies</h3>
              </div>
              <p className="subtle">
                Tap to add a copy. Remove individual tokens in the bag below.
              </p>
              <div className={abilities ? 'role-list' : 'tokens'}>
                {[...new Set(inSheetOrder)]
                  .filter((id) => canCopy(id, extra))
                  .map((id) => (
                    <TokenChoice
                      key={id}
                      id={id}
                      label={'Add a copy of ' + getCharacter(id).name}
                      abilities={abilities}
                      quantity={bag.filter((c) => c === id).length}
                      selected={repeated(bag, id)}
                      onClick={() => toggle(id, 1)}
                    />
                  ))}
              </div>
            </section>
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
          {optional(
            'Fabled & Loric',
            extra,
            <>
              <p className="subtle">
                Djinn · {jinxes.length ? 'Automatic for this sheet' : 'No jinxes on this sheet'}
              </p>
              {jinxes.map(({ first, second, reason }) => (
                <p key={first.id + second.id}>
                  <b>
                    {first.name} & {second.name}
                  </b>{' '}
                  · {reason}
                </p>
              ))}
              {storytellerGroups().map((group) => (
                <section key={group.title}>
                  <div className="team-rule">
                    <h3>{group.title}</h3>
                  </div>
                  <div className={abilities ? 'role-list' : 'tokens'}>
                    {group.items.map(({ character: { id }, hint }) => {
                      const locked = id === 'pope' && bag.some((b) => repeated(bag, b));
                      return (
                        <TokenChoice
                          key={id}
                          id={id}
                          selected={extra.includes(id)}
                          disabled={locked}
                          note={locked ? 'Remove duplicate tokens first' : hint}
                          abilities={abilities}
                          onClick={() =>
                            changeDetails({ storytellerCharacters: toggleExtra(extra, id) })
                          }
                        />
                      );
                    })}
                  </div>
                </section>
              ))}
            </>,
          )}
          {optional(
            'Travellers',
            travellers,
            <>
              <p className="subtle">
                Plan extra seats separately. Assign each Traveller and their team during setup.
              </p>
              <div className={abilities ? 'role-list' : 'tokens'}>
                {GUIDE_GROUPS.find((g) => g.id === 'travellers')!.characterIds.map((id) => (
                  <TokenChoice
                    key={id}
                    id={id}
                    abilities={abilities}
                    selected={travellers.includes(id)}
                    onClick={() => changeDetails({ travellers: toggleExtra(travellers, id) })}
                  />
                ))}
              </div>
            </>,
          )}
          {issue && <p className="check-note">{issue}</p>}
        </section>
      )}
      {picked}
      <small className="sample-note">Preview only · Clears on refresh</small>
    </div>
  );
}
