import { useState } from 'react';
import { CHARACTERS, getCharacter, NIGHT_SHEET, TRAVELLERS } from '../data/characters';
import { getScript, SCRIPT_LISTINGS, type Script } from '../data/scripts';
import { characterGuide, GUIDE_GROUPS } from '../data/guide/characters';
import { characterWiki, guideEdition, matchingJinxes } from '../data/guide/characters/reference';
import { EXAMPLES } from '../data/guide/characters/examples';
import { TERM_GROUPS, TERMS } from '../data/guide/terms';
import { INSTALL } from '../data/guide/install';
import { matchesAppInfo, searchGuide, type GuideHit } from '../data/guide/search';
import {
  RUNNING_A_GAME,
  MAKING_A_BAG,
  SCRIPT_ADVICE,
  THE_GOAL,
  type ExampleBag,
} from '../data/guide/advice';
import { sheetLabels, sheetTeams } from '../engine/setup/sheets';
import { publicJinxes } from '../engine/setup/jinxes';
import type { ReactNode } from 'react';
import { Icon } from './components/LineIcon';
import { Art, Abilities } from './components/GuideControls';
export type Browse = {
  group: string;
  query: string;
  role?: string;
  direct?: boolean;
  scriptId?: string;
  team?: string;
  abilities?: boolean;
};

const library = [...CHARACTERS].sort((a, b) => a.name.localeCompare(b.name)).map((c) => c.id);
const categories = [
  ...sheetTeams.map((team) => ({
    id: team,
    title: sheetLabels[team],
    characterIds: library.filter((id) => getCharacter(id).team === team),
  })),
  ...GUIDE_GROUPS,
];
const guideTopics = [
  ['run', 'Running a game'],
  ['bags', 'Bag advice & examples'],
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

export function Reference({
  catalog,
  toolbar,
  appInfo,
  extra,
  read,
  state,
  change,
  script,
  back,
  origin,
}: {
  catalog: readonly { script: Script; icon: string }[];
  toolbar?: ReactNode;
  appInfo?: ReactNode;
  extra?: ReactNode;
  read?: (id: string) => void;
  state: Browse;
  change: (next: Browse, scroll?: boolean) => void;
  script: Script;
  back: () => void;
  origin: string;
}) {
  const { query, group, role, abilities = false } = state;
  const [choosing, toggle] = useState(false);
  const display = (
    <Abilities
      show={abilities}
      change={(abilities) => change({ ...state, abilities }, false)}
      scope="all characters shown"
    />
  );
  const layout = abilities ? 1 : 0;
  const scripts = [script, ...catalog.map((c) => c.script).filter((c) => c.id !== script.id)];
  const sheet = scripts.find((s) => s.id === state.scriptId) ?? script;
  const index = scripts.indexOf(sheet);
  const icon = catalog.find((c) => c.script.id === sheet.id)?.icon ?? sheet.characterIds[0]!;
  const edition = SCRIPT_LISTINGS.some((entry) => entry.id === sheet.id)
    ? getCharacter(sheet.characterIds[0]!).edition
    : undefined;
  const recommended = edition
    ? TRAVELLERS.filter((c) => c.edition === edition).map((c) => c.id)
    : [];
  const select = (id: string) => {
    toggle(false);
    change({ ...state, group: id, query: '' });
  };
  const chooseScript = (id: string) => {
    toggle(false);
    change({ ...state, scriptId: id }, choosing);
  };
  const cycle = (offset: number) =>
    chooseScript(scripts[(index + offset + scripts.length) % scripts.length]!.id);
  const open = (id: string) => (read ? read(id) : change({ ...state, role: id }));
  const card = (id: string) => {
    const c = getCharacter(id);
    return (
      <button key={id} className="reference-role" aria-label={c.name} onClick={() => open(c.id)}>
        <Art id={id} />
        <span>
          {c.name}
          {layout === 1 && <small>{c.ability}</small>}
        </span>
        {abilities && <Icon name="next" size={16} />}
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
          role && !state.direct
            ? () => {
                const previous = { ...state };
                delete previous.role;
                change(previous);
              }
            : back
        }
      >
        <Icon name="back" size={17} />
        {role && !state.direct ? 'Info' : origin}
      </button>
      <h1 className="grow">{role ? getCharacter(role).name : 'Storyteller’s guide'}</h1>
      {toolbar}
    </div>
  );
  if (role)
    return (
      <ReferenceEntry
        role={role}
        nav={nav}
        jinxes={<Jinxes key={role} id={role} script={sheet} />}
      />
    );
  const hits = query.trim() ? searchGuide(query) : [];
  const ids = hits.flatMap((h) => (h.kind === 'character' ? [h.characterId] : []));
  const category = categories.find((t) => t.id === state.team) ?? categories[0]!;
  const appTopic = ['app', 'Phone tips & app info'] as const;
  const topics = appInfo ? [...guideTopics, appTopic] : guideTopics;
  const appMatch = appInfo && matchesAppInfo(query);
  const more = topics.some(([id]) => id === group);
  const chapter = ([id, title]: readonly [string, string]) => (
    <button key={id} onClick={() => select(id)} aria-pressed={!query.trim() && group === id}>
      {title}
      <Icon name="next" size={16} />
    </button>
  );
  const menu = (
    <div className="shelves">
      {(
        [
          ['script', 'Script'],
          ['characters', 'Characters'],
          ['words', 'Glossary'],
          ['more', 'More'],
        ] as const
      ).map(([id, title]) => (
        <button
          key={id}
          aria-pressed={group === id || (id === 'more' && more)}
          onClick={() => select(id)}
        >
          {title}
        </button>
      ))}
    </div>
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
          {ids.length > 0 && (
            <>
              <div className="guide-display">{display}</div>
              {roster(ids)}
            </>
          )}
          {hits.filter((h) => h.kind !== 'character').map(block)}
          {appMatch && <div className="chapters">{chapter(appTopic)}</div>}
          {!hits.length && !appMatch && (
            <p>No matches. Try a character name or a shorter phrase.</p>
          )}
        </>
      ) : (
        <>
          {menu}
          {group === 'script' && sheet.id === script.id && extra}
          {group === 'script' && (
            <>
              <div className="guide-sheet">
                <button aria-label="Previous script" onClick={() => cycle(-1)}>
                  <Icon name="back" />
                </button>
                <button
                  className="sheet-name"
                  aria-expanded={choosing}
                  aria-label={'Choose script · ' + sheet.name}
                  onClick={() => toggle(!choosing)}
                >
                  <Art key={icon} id={icon} />
                  <strong>{sheet.name}</strong>
                  <Icon name="down" size={16} />
                </button>
                <button aria-label="Next script" onClick={() => cycle(1)}>
                  <Icon name="arrow" />
                </button>
              </div>
              {choosing && (
                <div className="sheet-library">
                  {scripts.map((s) => (
                    <button
                      key={s.id}
                      aria-pressed={s === sheet}
                      onClick={() => chooseScript(s.id)}
                    >
                      <Art
                        id={catalog.find((c) => c.script.id === s.id)?.icon ?? s.characterIds[0]!}
                      />
                      <strong>{s.name}</strong>
                      {s === sheet && <Icon name="check" />}
                    </button>
                  ))}
                </div>
              )}
              {sheetTeams.map((team) => {
                const ids = sheet.characterIds.filter((id) => getCharacter(id).team === team);
                return (
                  ids.length > 0 && (
                    <section key={team}>
                      <div className="guide-display">
                        <h2 className="rule">{sheetLabels[team]}</h2>
                        {team ===
                          sheetTeams.find((t) =>
                            sheet.characterIds.some((id) => getCharacter(id).team === t),
                          ) && display}
                      </div>
                      {roster(ids)}
                    </section>
                  )
                );
              })}
              {recommended.length > 0 && (
                <section>
                  <h2 className="rule">Recommended Travellers</h2>
                  {roster(recommended)}
                </section>
              )}
            </>
          )}
          {group === 'characters' && (
            <>
              <div className="categories">
                {categories.map((t) => (
                  <button
                    key={t.id}
                    aria-pressed={category.id === t.id}
                    onClick={() => change({ ...state, team: t.id }, false)}
                  >
                    {t.title}
                  </button>
                ))}
              </div>
              <div className="guide-display">
                <h2 className="rule">
                  {category.title} · {category.characterIds.length}
                </h2>
                {display}
              </div>
              {roster(category.characterIds)}
            </>
          )}
          {(group === 'more' || more) && <div className="chapters">{topics.map(chapter)}</div>}
          {group === 'app' && appInfo}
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
                <section key={a.scriptId} id={'guide-' + a.scriptId}>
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
        </>
      )}
    </section>
  );
}

export function ReferenceEntry({
  role,
  nav,
  jinxes,
}: {
  role: string;
  nav: ReactNode;
  jinxes: ReactNode;
}) {
  const c = getCharacter(role),
    guide = characterGuide(role)!,
    example = EXAMPLES[role]!;
  const timing = [
    NIGHT_SHEET.firstNight.includes(role) && 'First night',
    NIGHT_SHEET.otherNight.includes(role) && 'Other nights',
  ].filter(Boolean);
  const tokens = [...new Set([...c.reminders, ...(c.remindersGlobal ?? [])])];
  return (
    <article className="reference book-0">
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
      {jinxes}
      <a href={characterWiki(c)} target="_blank" rel="noreferrer">
        {c.name} on the official wiki ↗
      </a>
    </article>
  );
}
