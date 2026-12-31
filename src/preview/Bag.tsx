import { useRef, useState } from 'react';
import type { Script } from '../data/scripts';
import { getCharacter } from '../data/characters';
import { bagCountGuide, bagCounts, changeOutsiderChoice } from '../engine/setup/counts';
import { sheetLabels, sheetTeams } from '../engine/setup/sheets';
import { Icon } from './Art';
import { Art, Heading } from './People';

import { canCopy, popeBluff, repeated } from '../engine/setup/pope';
import { stormChoices } from '../engine/characters/storyteller/stormCatcher';
import { shuffle } from '../engine/setup/randomDeal';
import { Abilities, Sheet, TokenChoice } from './Sheet';
import { storytellerGroups } from '../engine/setup/storytellerChoices';
import { publicJinxes } from '../engine/setup/jinxes';
import { GUIDE_GROUPS } from '../data/guide/characters';
import { bagAdvice } from '../engine/setup/bagAdvice';
import {
  bagHasBluffs,
  bluffChoices,
  fortuneTellerIn,
  redHerringChoices,
  randomExtras,
  NO_EXTRAS,
  type NightOneExtras,
  preparedBagProblem,
  noBluffsReason,
} from '../engine/setup/preparedBags';
import { contents, drunkChoices, emptyDetails, type Details } from './bagExamples';

export function Bag({
  layout = 0,
  script,
  purpose,
  details = emptyDetails,
  drawn = NO_EXTRAS,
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
  layout?: number;
  script: Script;
  purpose?: 'prepare' | 'host';
  details?: Details;
  drawn?: NightOneExtras;
  changeDetails?: (v: Partial<Details>, random?: Partial<NightOneExtras>) => void;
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
  save: () => void;
}) {
  const counts = bagCounts(bag);
  const extra = details.storytellerCharacters;
  const guide = bagCountGuide(script, count, bag, extra, counts, details.outsiderChoices);
  const review = contents({ count, bag, details });
  const issue = preparedBagProblem(script, review);
  const [rulesText, showRules] = useState(abilities);
  const [travellerText, showTravellers] = useState(abilities);
  const [purposes, showPurposes] = useState(false);
  const [filter, setFilter] = useState('');
  const [family, familyChange] = useState('');
  const groups = storytellerGroups()
    .map((g) => ({ ...g, items: g.items.filter((c) => !family || c.character.team === family) }))
    .filter((g) => g.items.length);
  const selectFamily = (next: string) => {
    familyChange(next);
    if (
      !storytellerGroups()
        .find((g) => g.title === filter)
        ?.items.some((i) => !next || i.character.team === next)
    )
      setFilter('');
  };
  const filtered = groups.filter((g) => !filter || filter === g.title).flatMap((g) => g.items);
  const missing = count - bag.length;
  const fixes = sheetTeams.flatMap((team) => {
    const expected = guide?.expected?.[team];
    if (expected === undefined || expected === counts[team]) return [];
    const delta = expected - counts[team];
    const name =
      team === 'townsfolk' || Math.abs(delta) > 1
        ? sheetLabels[team]
        : sheetLabels[team].slice(0, -1);
    return [
      <button key={team} onClick={() => jump(team)}>
        {delta < 0 ? 'Remove' : 'Add'} {Math.abs(delta)} {name}
        <Icon name="jump" size={13} />
      </button>,
    ];
  });
  const status =
    missing > 0
      ? 'Choose ' + missing + ' more character' + (missing === 1 ? '' : 's') + ' to finish the bag'
      : missing < 0
        ? 'Remove ' + -missing + ' extra character' + (missing === -1 ? '' : 's')
        : fixes.length
          ? 'Adjust the teams for ' + count + ' players'
          : issue;
  function randomBluffs() {
    const { extras, picked } = randomExtras(script, review, {
      now: details,
      picked: details.bluffs.length === 3 && !drawn.bluffs.length ? details : drawn,
    });
    changeDetails?.({ bluffs: extras.bluffs }, { bluffs: picked.bluffs });
  }
  const tips = bagAdvice(script, review);
  const travellerIds = GUIDE_GROUPS.find((g) => g.id === 'travellers')!.characterIds;
  const beliefs = drunkChoices(script, bag, details);
  const unclaimed = beliefs.filter((id) => !details.bluffs.includes(id));

  function drawOne(title: string, options: string[], pick: (id: string) => void, label = 'Random') {
    return (
      <button
        className="draw-one"
        disabled={!options.length}
        aria-label={label + ' · ' + title}
        onClick={() => {
          const id = shuffle(options)[0];
          if (id) pick(id);
        }}
      >
        <Icon name="shuffle" size={16} />
        {label}
      </button>
    );
  }
  function choices(
    title: string,
    source: string | undefined,
    options: string[],
    selected: string[],
    pick: (id: string) => void,
    {
      bluffs = false,
      pool = options,
      onDraw = pick,
    }: {
      bluffs?: boolean;
      pool?: string[];
      onDraw?: (id: string) => void;
    } = {},
  ) {
    const limit = bluffs ? 3 : 1;
    return (
      <section className="bag-choice" aria-label={title}>
        <div className="decision-head">
          {source && <Art id={source} />}
          <h3>
            {title}{' '}
            <strong>
              {selected.length} / {limit}
            </strong>
          </h3>
          {!bluffs ? (
            drawOne(title, pool, onDraw)
          ) : (
            <button
              disabled={!options.length}
              aria-label={'Random · ' + title}
              onClick={randomBluffs}
            >
              <Icon name="shuffle" size={16} />
              Random
            </button>
          )}
        </div>
        <div className={abilities ? 'role-list' : 'tokens'}>
          {options.map((id) => (
            <TokenChoice
              key={id}
              id={id}
              abilities={abilities}
              selected={selected.includes(id)}
              disabled={limit > 1 && selected.length >= limit && !selected.includes(id)}
              onClick={() => pick(id)}
              {...(bluffs && popeBluff(bag, id, extra) ? { note: 'Duplicate' } : {})}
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
  const [help, explain] = useState('');
  const toggleRule = (id: string) =>
    changeDetails?.({ storytellerCharacters: toggleExtra(extra, id) });
  const lockedRule = (id: string) => id === 'pope' && bag.some((b) => repeated(bag, b));
  const toggleTraveller = (id: string) =>
    changeDetails?.({ travellers: toggleExtra(travellers, id) });
  const purposeChoice = (
    <button
      className="purpose-button"
      aria-expanded={purposes}
      onClick={() => showPurposes(!purposes)}
    >
      <span>{filter || 'Purpose'}</span>
      <Icon name="down" size={14} />
    </button>
  );
  const randomRule = drawOne(
    'Fabled & Loric',
    filtered.map((c) => c.character.id).filter((id) => !extra.includes(id)),
    (id) => changeDetails?.({ storytellerCharacters: [...extra, id] }),
    'Add random',
  );
  const optional = (title: string, ids: string[], body: React.ReactNode) => {
    const visits = title === 'Travellers';
    const about = visits
      ? 'Travellers join as extra players. Choose their team privately. Plan them here and seat them when you host.'
      : 'Fabled help the table run smoothly, like giving newcomers time to speak. Loric change the rules, like having two Storytellers. Neither takes a player seat.';
    return (
      <details className="optional-rules" data-tools="inline">
        <summary>
          <span>{title}</span>
          <button
            className="rule-help"
            aria-label={'About ' + title}
            aria-expanded={help === title}
            onClick={() => explain(help === title ? '' : title)}
          >
            <Icon name="info" size={16} />
          </button>
          {ids.slice(0, 3).map((id) => (
            <Art key={id} id={id} />
          ))}
          <small>{ids.length ? ids.length + ' selected' : '+ Add'}</small>
          <span className="optional-tools">
            {visits ? (
              <Abilities show={travellerText} change={showTravellers} scope="Travellers" />
            ) : (
              <Abilities show={rulesText} change={showRules} scope="Fabled and Loric" />
            )}
            {visits
              ? drawOne(
                  'Traveller',
                  travellerIds.filter((id) => !travellers.includes(id)),
                  toggleTraveller,
                  'Add random',
                )
              : randomRule}
          </span>
          <Icon name="down" size={16} />
        </summary>
        {help === title && <p className="rule-hint">{about}</p>}
        {body}
      </details>
    );
  };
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
  const copies = [...new Set(inSheetOrder)].filter((id) => canCopy(id, extra));
  const picked = (
    <div className="picked">
      <strong>
        In the bag{' '}
        <small>
          {bag.length} / {count}
          {travellers.length > 0 &&
            ' + ' + travellers.length + (travellers.length === 1 ? ' Traveller' : ' Travellers')}
        </small>
      </strong>
      <div className="picked-roles">
        {!bag.length && !travellers.length && <p>Pick characters or tap Random.</p>}
        {inSheetOrder.map((id, i) => (
          <button
            key={id + i}
            onClick={() => toggle(id)}
            aria-label={'Remove ' + getCharacter(id).name}
          >
            <Art id={id} />
          </button>
        ))}
        {travellers.map((id) => (
          <button
            key={id}
            className="bag-traveller"
            aria-label={'Remove ' + getCharacter(id).name}
            onClick={() => toggleTraveller(id)}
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
          <button className="primary" disabled={!!issue} onClick={save}>
            {purpose === 'host' ? 'Keep setup' : 'Save bag'}
          </button>
        </div>
      </div>
      {!!extra.length && (
        <div className="picked-roles picked-effects" aria-label="Extra rules">
          <span>
            Fabled &amp; Loric<small>No player seats</small>
          </span>
          {extra.map((id) => (
            <button
              key={id}
              disabled={lockedRule(id)}
              aria-label={'Remove ' + getCharacter(id).name}
              onClick={() => toggleRule(id)}
            >
              <Art id={id} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
  return (
    <div className="bag-layout" data-style={layout} ref={area}>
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
      {!!guide?.changes.length && (
        <div className="modifiers">
          {guide.changes.map((c) => (
            <div className="change-note" key={c.id}>
              <Art id={c.id} />
              <span>
                <strong>{c.name}</strong>{' '}
                {c.delta === null
                  ? 'Outsider count varies'
                  : c.delta === 0
                    ? 'Standard count'
                    : (c.delta > 0 ? '+' : '') +
                      c.delta +
                      (Math.abs(c.delta) === 1 ? ' Outsider' : ' Outsiders')}
              </span>
              {c.options && (
                <div role="group" aria-label={c.name + ' Outsider adjustment'}>
                  {c.options.map((o) => (
                    <button
                      key={o.delta}
                      disabled={!!o.reason}
                      aria-pressed={c.selected === o.delta}
                      onClick={() =>
                        changeDetails?.({
                          outsiderChoices: changeOutsiderChoice(
                            details.outsiderChoices,
                            c.id,
                            o.delta,
                          ),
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
        </div>
      )}
      {problem && (
        <p role="alert" className="note">
          {problem}
        </p>
      )}
      <h2 className="bag-section">Script</h2>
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
              <div className="decision-head">
                <Art id="pope" />
                <h3>Pope · Copies</h3>
                {drawOne('Pope copy', copies, (id) => toggle(id, 1))}
              </div>
              <p className="subtle">
                Tap to add a copy. Remove individual tokens in the bag below.
              </p>
              <div className={abilities ? 'role-list' : 'tokens'}>
                {copies.map((id) => (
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
              'stormcatcher',
              stormChoices(script),
              details.stormCatcher ? [details.stormCatcher] : [],
              (id) => changeDetails({ stormCatcher: id }),
            )}
          {bag.includes('drunk') &&
            choices(
              'Drunk thinks they are',
              'drunk',
              beliefs,
              details.drunkBelieves ? [details.drunkBelieves] : [],
              (id) => changeDetails({ drunkBelieves: id }),
              { pool: unclaimed.length ? unclaimed : beliefs },
            )}
          {fortuneTellerIn(bag, details.drunkBelieves) &&
            choices(
              'Red herring',
              'fortuneteller',
              redHerringChoices(bag),
              details.redHerring ? [details.redHerring] : [],
              (id) => changeDetails({ redHerring: id }),
              { onDraw: (redHerring) => changeDetails({ redHerring }, { redHerring }) },
            )}
          {bagHasBluffs(count, extra) ? (
            choices(
              'Demon bluffs',
              bag.find((id) => getCharacter(id).team === 'demon'),
              bluffChoices(script, bag, extra),
              details.bluffs,
              (id) =>
                changeDetails({
                  bluffs: details.bluffs.includes(id)
                    ? details.bluffs.filter((b) => b !== id)
                    : [...details.bluffs, id],
                }),
              { bluffs: true },
            )
          ) : (
            <p className="subtle">{noBluffsReason(extra)}</p>
          )}
          <h2 className="bag-section">Optional characters</h2>
          {optional(
            'Fabled & Loric',
            extra,
            <>
              <div className="optional-filter">
                <div className="family" role="group" aria-label="Character type">
                  {['', 'fabled', 'loric'].map((v) => (
                    <button key={v} aria-pressed={family === v} onClick={() => selectFamily(v)}>
                      {v ? (v === 'fabled' ? 'Fabled' : 'Loric') : 'All'}
                    </button>
                  ))}
                </div>
                {purposeChoice}
              </div>
              {purposes && (
                <div className="tool-grid purposes">
                  {['', ...groups.map((g) => g.title)].map((title) => (
                    <button
                      key={title}
                      aria-pressed={filter === title}
                      onClick={() => {
                        setFilter(title);
                        showPurposes(false);
                      }}
                    >
                      {title || 'All purposes'}
                    </button>
                  ))}
                </div>
              )}
              <div className={rulesText ? 'role-list' : 'tokens'}>
                {filtered.map(({ character: { id }, hint }) => {
                  const locked = lockedRule(id);
                  return (
                    <TokenChoice
                      key={id}
                      id={id}
                      selected={extra.includes(id)}
                      disabled={locked}
                      {...(locked
                        ? { note: 'Remove duplicate tokens first' }
                        : filter || rulesText
                          ? { note: hint }
                          : {})}
                      abilities={rulesText}
                      onClick={() => toggleRule(id)}
                    />
                  );
                })}
              </div>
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
            </>,
          )}
          {optional(
            'Travellers',
            travellers,
            <>
              <div className={travellerText ? 'role-list' : 'tokens'}>
                {travellerIds.map((id) => (
                  <TokenChoice
                    key={id}
                    id={id}
                    abilities={travellerText}
                    selected={travellers.includes(id)}
                    onClick={() => toggleTraveller(id)}
                  />
                ))}
              </div>
            </>,
          )}
        </section>
      )}
      {tips.length > 0 && (
        <details className="bag-tips">
          <summary>
            <Icon name="book" size={20} />
            <strong>Bag tips</strong>
            <span>{tips.length > 1 ? tips.length + ' suggestions' : tips[0]!.title}</span>
            <Icon name="down" size={16} />
          </summary>
          {tips.map((t) => (
            <p key={t.title}>
              {tips.length > 1 && <strong>{t.title}</strong>} {t.why}
            </p>
          ))}
        </details>
      )}
      {issue && (
        <div className="check-note" role="status">
          <strong>
            <Icon name="arrow" size={18} />
            {status}
          </strong>
          {guide?.problem && missing !== 0 && <p>{guide.problem}</p>}
          {fixes.length > 0 && <div>{fixes}</div>}
        </div>
      )}
      {picked}
      <small className="sample-note">Preview only · Clears on refresh</small>
    </div>
  );
}
