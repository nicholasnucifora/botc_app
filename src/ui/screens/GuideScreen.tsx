import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigation } from '../../app/navigation';
import { getCharacter } from '../../data/characters';
import {
  MAKING_A_BAG,
  RUNNING_A_GAME,
  SCRIPT_ADVICE,
  THE_GOAL,
  type AdviceSection,
  type ExampleBag,
} from '../../data/guide/advice';
import { CHARACTER_GUIDE, SCRIPT_TRAVELLERS } from '../../data/guide/characters';
import { searchGuide, type GuideHit } from '../../data/guide/search';
import { TERMS, TERM_GROUPS, type Term } from '../../data/guide/terms';
import type { Team } from '../../data/schema';
import { getScript } from '../../data/scripts';
import { CharacterToken } from '../components/CharacterToken';

const QUIZ_URL = 'https://quiz.bloodontheclocktower.com/';

/**
 * The Storyteller's guide: search, the words, every character (how to run it and its edge cases),
 * running a good game, and making a good bag with example bags for each script. It opens over the
 * screen it came from, and back goes straight there (in a game: back to the game).
 *
 * `open` opens one part: "words", "characters", "running", "bags", or a script's id (its bags).
 * `scriptId` puts that script's characters first (the game being played).
 */
export function GuideScreen({ open, scriptId }: { open?: string; scriptId?: string }) {
  const back = useNavigation((s) => s.back);
  const [query, setQuery] = useState('');
  return (
    <main className="screen">
      <header className="screen-header">
        <button className="back-button" onClick={back} aria-label="Back">
          ‹
        </button>
        <h1>Storyteller’s guide</h1>
      </header>
      <input
        type="search"
        className="guide-search"
        placeholder="Search: dusk, Sailor, mad, Poisoner…"
        aria-label="Search the guide"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {query.trim() ? (
        <SearchResults query={query} />
      ) : (
        <GuideParts {...(open && { open })} {...(scriptId && { scriptId })} />
      )}
    </main>
  );
}

function GuideParts({ open, scriptId }: { open?: string; scriptId?: string }) {
  const scriptBags = SCRIPT_ADVICE.some((a) => a.scriptId === open);
  // The game's script first, then the rest.
  const scripts = [
    ...SCRIPT_ADVICE.filter((a) => a.scriptId === scriptId),
    ...SCRIPT_ADVICE.filter((a) => a.scriptId !== scriptId),
  ];
  return (
    <>
      <section className="card guide-intro">
        <p>
          New to storytelling? You don’t need to know it all. The app runs the rules: it wakes
          everyone in the right order, works out what happens, and asks you whenever something is
          your call. This is the rest.
        </p>
        <p className="guide-goal">
          <strong>The goal.</strong> {THE_GOAL}
        </p>
      </section>

      <Fold
        id="words"
        title="Words you’ll see"
        hint="Dusk, drunk, register as, mad, execution vs dying…"
        startOpen={open === 'words'}
      >
        {TERM_GROUPS.map((group) => (
          <section key={group.id}>
            <h3 className="section-title">{group.title}</h3>
            <Words terms={TERMS.filter((t) => t.group === group.id)} />
          </section>
        ))}
      </Fold>

      <Fold
        id="characters"
        title="Characters"
        hint="How to run each one, and the tricky cases"
        startOpen={open === 'characters'}
      >
        {scripts.map((advice) => (
          <Fold
            key={advice.scriptId}
            id={`characters-${advice.scriptId}`}
            title={getScript(advice.scriptId).name}
            startOpen={false}
            nested
          >
            <ScriptCharacters scriptId={advice.scriptId} />
          </Fold>
        ))}
      </Fold>

      <Fold
        id="running"
        title="Running a good game"
        hint="A close finish, wrong info that fits, backing up bluffs, mistakes"
        startOpen={open === 'running'}
      >
        {RUNNING_A_GAME.map((section) => (
          <Advice key={section.title} section={section} />
        ))}
      </Fold>

      <Fold
        id="bags"
        title="Making a good bag"
        hint="What to look out for, and example bags for each script"
        startOpen={open === 'bags' || scriptBags}
        scrollTo={open === 'bags'}
      >
        {MAKING_A_BAG.map((section) => (
          <Advice key={section.title} section={section} />
        ))}
        <h3 className="section-title">Script by script</h3>
        {scripts.map((advice) => (
          <Fold
            key={advice.scriptId}
            id={advice.scriptId}
            title={getScript(advice.scriptId).name}
            hint={advice.level}
            startOpen={open === advice.scriptId}
            scrollTo={open === advice.scriptId}
            nested
          >
            <p style={{ margin: 0 }}>{advice.about}</p>
            <ul className="guide-points">
              {advice.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
            <h3 className="section-title">Example bags</h3>
            {advice.examples.map((example) => (
              <ExampleBagView key={example.title} example={example} />
            ))}
          </Fold>
        ))}
      </Fold>

      <a className="card guide-link" href={QUIZ_URL} target="_blank" rel="noreferrer">
        <span className="grow">
          <strong>Test yourself: the official quizzes</strong>
          <span className="action-hint">
            Fundamentals, Travellers, Fabled, and easy and intermediate quizzes for each script. A
            good way in; the app keeps you on track during a game.
          </span>
        </span>
        <span aria-hidden="true">↗</span>
      </a>

      <p className="muted" style={{ fontSize: '0.85rem', margin: 0 }}>
        Written for this app from the official rules, glossary, Storyteller advice and character
        pages on the{' '}
        <a
          href="https://wiki.bloodontheclocktower.com/"
          target="_blank"
          rel="noreferrer"
          style={{ color: 'var(--accent)' }}
        >
          Blood on the Clocktower wiki
        </a>
        , which has much more on every character.
      </p>
    </>
  );
}

/** What a search finds, grouped. */
function SearchResults({ query }: { query: string }) {
  const hits = useMemo(() => searchGuide(query), [query]);
  if (hits.length === 0) {
    return (
      <p className="muted" style={{ margin: 0 }}>
        Nothing found for “{query.trim()}”.
      </p>
    );
  }
  const of = <K extends GuideHit['kind']>(kind: K) =>
    hits.filter((h): h is Extract<GuideHit, { kind: K }> => h.kind === kind);
  const words = of('word');
  const characters = of('character');
  const advice = of('advice');
  const examples = of('example');
  return (
    <>
      {words.length > 0 && (
        <section className="card">
          <h3 className="section-title">Words</h3>
          <Words terms={words.map((w) => TERMS.find((t) => t.id === w.termId)!)} />
        </section>
      )}
      {characters.length > 0 && (
        <section className="card">
          <h3 className="section-title">Characters</h3>
          <ul className="guide-characters">
            {characters.map((c) => (
              <CharacterEntry
                key={c.characterId}
                id={c.characterId}
                startOpen={characters.length <= 2}
              />
            ))}
          </ul>
        </section>
      )}
      {advice.map((a) => (
        <section key={a.title} className="card">
          <Advice section={a} />
        </section>
      ))}
      {examples.length > 0 && (
        <section className="card fold-body">
          <h3 className="section-title">Example bags</h3>
          {examples.map((e) => (
            <ExampleBagView key={e.example.title} example={e.example} />
          ))}
        </section>
      )}
    </>
  );
}

function Words({ terms }: { terms: readonly Term[] }) {
  return (
    <dl className="guide-terms">
      {terms.map((term) => (
        <div key={term.id}>
          <dt>{term.word}</dt>
          <dd>
            {term.means}
            {term.example && <span className="guide-example">{term.example}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

const TEAMS: ReadonlyArray<[Team, string]> = [
  ['townsfolk', 'Townsfolk'],
  ['outsider', 'Outsiders'],
  ['minion', 'Minions'],
  ['demon', 'Demons'],
];

/** A script's characters, then its Travellers, each opening to how to run it. */
function ScriptCharacters({ scriptId }: { scriptId: string }) {
  const characters = getScript(scriptId).characterIds.map(getCharacter);
  return (
    <>
      {TEAMS.map(([team, heading]) => (
        <section key={team}>
          <h3 className="section-title">{heading}</h3>
          <ul className="guide-characters">
            {characters
              .filter((c) => c.team === team)
              .map((c) => (
                <CharacterEntry key={c.id} id={c.id} startOpen={false} />
              ))}
          </ul>
        </section>
      ))}
      <section>
        <h3 className="section-title">Travellers</h3>
        <ul className="guide-characters">
          {(SCRIPT_TRAVELLERS[scriptId] ?? []).map((id) => (
            <CharacterEntry key={id} id={id} startOpen={false} />
          ))}
        </ul>
      </section>
    </>
  );
}

/** A character: its token, name and what it means for the game; tap for the rest. */
function CharacterEntry({ id, startOpen }: { id: string; startOpen: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const character = getCharacter(id);
  const guide = CHARACTER_GUIDE[id];
  return (
    <li className="guide-character">
      <button className="fold-head" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <CharacterToken character={character} size={40} />
        <span className="grow">
          <strong>{character.name}</strong>
          {guide && <span className="action-hint">{guide.tip}</span>}
        </span>
        <span className="muted" aria-hidden="true">
          {open ? '▲' : '▼'}
        </span>
      </button>
      {open && <CharacterDetails id={id} />}
    </li>
  );
}

/** Everything the guide says about a character: its ability, how to run it, the tricky cases. */
export function CharacterDetails({ id }: { id: string }) {
  const character = getCharacter(id);
  const guide = CHARACTER_GUIDE[id];
  return (
    <div className="guide-character-details">
      <p className="guide-ability">{character.ability}</p>
      {guide && (
        <>
          <h4 className="section-title">How to run it</h4>
          <ul className="guide-points">
            {guide.run.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          {guide.edge.length > 0 && (
            <>
              <h4 className="section-title">Good to know</h4>
              <ul className="guide-points">
                {guide.edge.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </div>
  );
}

function ExampleBagView({ example }: { example: ExampleBag }) {
  return (
    <div className="guide-example-bag">
      <div>
        <strong>{example.title}</strong>{' '}
        <span className="muted">
          · {example.players} players{example.official ? ' · from the official advice' : ''}
        </span>
      </div>
      <div className="guide-bag">
        {example.characterIds.map((id) => (
          <span key={id} className="guide-bag-token">
            <CharacterToken character={getCharacter(id)} size={36} />
            <span>
              {getCharacter(id).name}
              {id === 'drunk' && example.drunkBelieves && (
                <span className="muted"> (thinks: {getCharacter(example.drunkBelieves).name})</span>
              )}
            </span>
          </span>
        ))}
      </div>
      <p style={{ margin: 0 }}>{example.why}</p>
      <p className="muted" style={{ margin: 0 }}>
        <strong>Watch for:</strong> {example.watch}
      </p>
    </div>
  );
}

/** A part of the guide you tap to open. */
function Fold({
  id,
  title,
  hint,
  startOpen,
  scrollTo = false,
  nested = false,
  children,
}: {
  id: string;
  title: string;
  hint?: string;
  startOpen: boolean;
  /** Scroll to it when the guide opens: for a part further down, like a script's bags. */
  scrollTo?: boolean;
  nested?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(startOpen);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    // Opened from elsewhere ("How to make a good bag"): start there. A part opened only because
    // one inside it was asked for leaves the scrolling to that one.
    if (scrollTo) ref.current?.scrollIntoView({ block: 'start' });
  }, [scrollTo]);
  return (
    <section ref={ref} id={`guide-${id}`} className={`fold${nested ? ' nested' : ' card'}`}>
      <button className="fold-head" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <span className="grow">
          <strong>{title}</strong>
          {hint && <span className="action-hint">{hint}</span>}
        </span>
        <span className="muted" aria-hidden="true">
          {open ? '▲' : '▼'}
        </span>
      </button>
      {open && <div className="fold-body">{children}</div>}
    </section>
  );
}

function Advice({ section }: { section: AdviceSection }) {
  return (
    <section>
      <h3 className="section-title">{section.title}</h3>
      <ul className="guide-points">
        {section.points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
    </section>
  );
}
