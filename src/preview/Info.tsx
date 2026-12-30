import { useState } from 'react';
import { CHARACTERS, getCharacter, NIGHT_SHEET } from '../data/characters';
import { getScript, type Script } from '../data/scripts';
import { characterGuide, GUIDE_GROUPS, OTHER_CHARACTER_IDS } from '../data/guide/characters';
import { characterWiki, guideEdition, matchingJinxes } from '../data/guide/characters/reference';
import { EXAMPLES } from '../data/guide/characters/examples';
import { TERM_GROUPS, TERMS } from '../data/guide/terms';
import { INSTALL } from '../data/guide/install';
import { searchGuide, type GuideHit } from '../data/guide/search';
import {
  RUNNING_A_GAME,
  MAKING_A_BAG,
  SCRIPT_ADVICE,
  THE_GOAL,
  type ExampleBag,
} from '../data/guide/advice';
import { sheetLabels, sheetTeams } from '../engine/setup/sheets';
import { publicJinxes } from '../engine/setup/jinxes';
import { catalog, type Browse } from './sample';
import { Icon } from './Art';
import { Art } from './People';

const library = [...CHARACTERS].sort((a, b) => a.name.localeCompare(b.name)).map((c) => c.id);
const topics = [
  ['run', 'Running a game'],
  ['bags', 'Bag advice & examples'],
  ['words', 'Glossary'],
  ['links', 'Install & resources'],
] as const;

function Jinxes({ id, script }: { id: string; script: Script }) {
  const [query, search] = useState('');
  const pairs = matchingJinxes(id, query);
  const current = publicJinxes(script).filter(
    (p) => id === 'djinn' || [p.first.id, p.second.id].includes(id),
  );
  if (!matchingJinxes(id, '').length) return null;
  return (
    <details>
      <summary>
        Djinn rules · {current.length} on {script.name}
      </summary>
      <p>Apply a rule when both characters appear on the public sheet, even if neither is dealt.</p>
      {current.map((p) => (
        <p key={p.first.id + p.second.id}>
          <b>
            {p.first.name} & {p.second.name}
          </b>{' '}
          · {p.reason}
        </p>
      ))}
      <input
        type="search"
        placeholder="Search all pairs"
        aria-label="Search jinxes"
        value={query}
        onChange={(e) => search(e.target.value)}
      />
      {pairs.map((p) => (
        <p key={p.first.id + p.second.id}>
          <b>
            {p.first.name} & {p.second.name}
          </b>{' '}
          · {p.reason}
        </p>
      ))}
      {!pairs.length && <p>No matching pair.</p>}
    </details>
  );
}

export function Info({
  layout,
  state,
  change,
  script,
  back,
  origin,
}: {
  layout: number;
  state: Browse;
  change: (next: Browse, scroll?: boolean) => void;
  script: Script;
  back: () => void;
  origin: string;
}) {
  const { query, group, role, full } = state;

  const scripts = [script, ...catalog.map((c) => c.script).filter((c) => c.id !== script.id)];
  const groups = [
    { id: 'script', title: script.name, characterIds: script.characterIds },
    ...GUIDE_GROUPS,
    ...scripts
      .slice(1)
      .map((s) => ({ id: 'sheet-' + s.id, title: s.name, characterIds: s.characterIds })),
    ...(OTHER_CHARACTER_IDS.length
      ? [{ id: 'other', title: 'Other characters', characterIds: OTHER_CHARACTER_IDS }]
      : []),
    { id: 'all', title: 'All characters', characterIds: library },
  ];
  const selected = groups.find((g) => g.id === group);
  const select = (id: string) => change({ group: id, query: '' });
  const open = (id: string) => change({ ...state, role: id, full: false }, true);
  const card = (id: string) => {
    const c = getCharacter(id);
    return (
      <button key={id} className="reference-role" aria-label={c.name} onClick={() => open(c.id)}>
        <Art id={id} />
        <span>
          {c.name}
          {layout === 1 && <small>{c.ability}</small>}
          {layout === 3 && <small>{c.team}</small>}
        </span>
        {(layout === 1 || layout === 3) && <Icon name="next" size={16} />}
      </button>
    );
  };
  const roster = (ids: readonly string[]) => <div className="guide-roles">{ids.map(card)}</div>;
  const sample = (b: ExampleBag) => (
    <details key={b.title}>
      <summary>
        {b.title} · {b.players} players
      </summary>
      {roster(b.characterIds)}
      {b.drunkBelieves && <p>Drunk thinks they are the {getCharacter(b.drunkBelieves).name}.</p>}
      <p>{b.why}</p>
      <p>{b.watch}</p>
    </details>
  );
  const block = (hit: GuideHit) => {
    switch (hit.kind) {
      case 'character':
        return card(hit.characterId);
      case 'word': {
        const t = TERMS.find((t) => t.id === hit.termId)!;
        return (
          <details key={t.id}>
            <summary>{t.word}</summary>
            <p>{t.means}</p>
            {t.example && <p>{t.example}</p>}
          </details>
        );
      }
      case 'example':
        return sample(hit.example);
      case 'advice':
        return (
          <details key={hit.title}>
            <summary>{hit.title}</summary>
            <ul>
              {hit.points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </details>
        );
    }
  };
  const nav = (
    <div className="guide-head">
      <button
        onClick={
          role ? () => change(full ? { ...state, full: false } : { query, group }, true) : back
        }
      >
        <Icon name="back" size={17} />
        {role ? (full ? 'Summary' : 'Info') : origin}
      </button>
      <h1>{role ? getCharacter(role).name : 'Storyteller’s guide'}</h1>
    </div>
  );
  if (role) {
    const c = getCharacter(role),
      guide = characterGuide(role)!,
      example = EXAMPLES[role]!;
    const timing = [
      NIGHT_SHEET.firstNight.includes(role) && 'First night',
      NIGHT_SHEET.otherNight.includes(role) && 'Other nights',
    ].filter(Boolean);
    const tokens = [...new Set([...c.reminders, ...(c.remindersGlobal ?? [])])];
    return (
      <article className={'reference book-' + layout}>
        {nav}
        <div className="guide-intro">
          <Art id={role} />
          <div>
            <small className="eyebrow">
              {c.team} · {guideEdition(c)}
            </small>
            <p>{c.ability}</p>
          </div>
        </div>
        <p>{guide.tip}</p>
        {!full ? (
          <button className="primary" onClick={() => change({ ...state, full: true }, true)}>
            Full guide <Icon name="arrow" />
          </button>
        ) : (
          <>
            <h2 className="rule">How to run it</h2>
            <ol>
              {guide.run.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ol>
            <aside>
              <strong>{example.situation}</strong>
              <p>{example.ruling}</p>
            </aside>
            <h2 className="rule">What to watch for</h2>
            <ul>
              {guide.edge.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
            {timing.length > 0 && (
              <p>
                <b>Night order</b> · {timing.join(' · ')}
              </p>
            )}
            {tokens.length > 0 && (
              <p>
                <b>Reminders</b> · {tokens.join(', ')}
              </p>
            )}
            <Jinxes id={role} script={script} />
            <a href={characterWiki(c)} target="_blank" rel="noreferrer">
              {c.name} on the official wiki ↗
            </a>
          </>
        )}
      </article>
    );
  }
  const hits = query.trim() ? searchGuide(query) : [];
  const ids = hits.flatMap((h) => (h.kind === 'character' ? [h.characterId] : []));
  const active = selected?.characterIds ?? [];
  const teams = sheetTeams.filter((t) => active.some((id) => getCharacter(id).team === t));
  const chapters = topics.map(([id, title]) => (
    <button key={id} onClick={() => select(id)} aria-pressed={group === id}>
      {title}
    </button>
  ));
  const menu = (
    <select aria-label="Guide section" value={group} onChange={(e) => select(e.target.value)}>
      {groups.map((g) => (
        <option key={g.id} value={g.id}>
          {g.title}
        </option>
      ))}
      {topics.map(([id, name]) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </select>
  );
  return (
    <section className={'reference book-' + layout}>
      {nav}
      <label className="find">
        <Icon name="search" />
        <input
          type="search"
          value={query}
          placeholder="Find a character, term or rule"
          aria-label="Search the guide"
          onChange={(e) => change({ ...state, query: e.target.value }, false)}
        />
      </label>
      {query.trim() ? (
        <>
          {ids.length > 0 && roster(ids)}
          {hits.filter((h) => h.kind !== 'character').map(block)}
          {!hits.length && <p>No matches. Try a character name or a shorter phrase.</p>}
        </>
      ) : (
        <>
          <div className="guide-menu">
            {menu}
            {layout !== 2 && (
              <div className="shelves">
                {groups.slice(0, 4).map((g, i) => (
                  <button key={g.id} aria-pressed={g.id === group} onClick={() => select(g.id)}>
                    {i === 0 ? 'Script' : g.title}
                  </button>
                ))}
              </div>
            )}
          </div>
          {layout === 2 && (
            <div className="guide-covers">
              {groups.slice(0, 4).map((g, i) => (
                <button key={g.id} onClick={() => select(g.id)} aria-pressed={group === g.id}>
                  <Art
                    id={i === 0 ? script.characterIds[0]! : ['', 'butcher', 'fibbin', 'knaves'][i]!}
                  />
                  {i === 0 ? 'Script' : g.title}
                </button>
              ))}
            </div>
          )}
          {layout === 3 && <div className="chapters">{chapters}</div>}
          {selected && (
            <>
              {group === 'all' || layout === 3
                ? roster(
                    [...active].sort((a, b) =>
                      getCharacter(a).name.localeCompare(getCharacter(b).name),
                    ),
                  )
                : teams.length
                  ? teams.map((t) => (
                      <section key={t}>
                        <h2 className="rule">{sheetLabels[t]}</h2>
                        {roster(active.filter((id) => getCharacter(id).team === t))}
                      </section>
                    ))
                  : roster(active)}
            </>
          )}
          {group === 'run' && (
            <>
              <p>{THE_GOAL}</p>
              {RUNNING_A_GAME.map((a) => block({ ...a, kind: 'advice' }))}
            </>
          )}
          {group === 'words' &&
            TERM_GROUPS.map((g) => (
              <section key={g.id}>
                <h2 className="rule">{g.title}</h2>
                {TERMS.filter((t) => t.group === g.id).map((t) =>
                  block({ kind: 'word', termId: t.id }),
                )}
              </section>
            ))}
          {group === 'bags' && (
            <>
              {MAKING_A_BAG.map((a) => block({ ...a, kind: 'advice' }))}
              {SCRIPT_ADVICE.map((a) => (
                <section key={a.scriptId}>
                  <h2 className="rule">{getScript(a.scriptId).name}</h2>
                  <p>{a.about}</p>
                  {block({ kind: 'advice', title: a.level + ' tips', points: a.points })}
                  {a.examples.map(sample)}
                </section>
              ))}
            </>
          )}
          {group === 'links' && (
            <>
              <h2 className="rule">{INSTALL.title}</h2>
              <p>{INSTALL.why}</p>
              {block({ kind: 'advice', title: 'Android', points: INSTALL.android })}
              {block({
                kind: 'advice',
                title: 'iPhone',
                points: [...INSTALL.apple, INSTALL.appleNote],
              })}
              <p>{INSTALL.other}</p>
              <a href="https://quiz.bloodontheclocktower.com/" target="_blank" rel="noreferrer">
                Official quizzes ↗
              </a>
              <a href="https://wiki.bloodontheclocktower.com/" target="_blank" rel="noreferrer">
                Official wiki ↗
              </a>
            </>
          )}
          {layout !== 3 && <div className="chapters">{chapters}</div>}
        </>
      )}
    </section>
  );
}
