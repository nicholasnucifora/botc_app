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
import { TERMS, type Term } from '../../data/guide/terms';
import type { Team } from '../../data/schema';
import { getScript } from '../../data/scripts';
import { CharacterToken } from '../components/CharacterToken';
import { InstallSteps } from '../components/InstallSteps';
import { Sheet } from '../components/Sheet';

const QUIZ_URL = 'https://quiz.bloodontheclocktower.com/';

/** Searches to try, so it's clear what the search is for. */
const TRY = ['dusk', 'drunk', 'register as', 'mad', 'execution', 'Poisoner'];

/**
 * The Storyteller's guide: search first (every word, character, piece of advice and example bag),
 * then the characters as pictures, running a good game, and making a good bag with example bags
 * for each script. It opens over the screen it came from, and back goes straight there (in a
 * game: back to the game).
 *
 * `open` opens one part: "characters", "running", "bags", or a script's id (its bags).
 * `scriptId` puts that script's characters first and open (the game being played).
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
      <section className="guide-search-card">
        <label className="guide-search-box">
          <SearchIcon />
          <input
            type="search"
            placeholder="Search any word, character or rule"
            aria-label="Search the guide"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        {!query && (
          <div className="guide-search-try">
            <span className="muted">Try</span>
            {TRY.map((word) => (
              <button key={word} className="chip" onClick={() => setQuery(word)}>
                {word}
              </button>
            ))}
          </div>
        )}
      </section>
      {query.trim() ? (
        <SearchResults query={query} />
      ) : (
        <GuideParts {...(open && { open })} {...(scriptId && { scriptId })} />
      )}
    </main>
  );
}

function SearchIcon() {
  return (
    <svg
      className="guide-search-icon"
      viewBox="0 0 24 24"
      width="22"
      height="22"
      aria-hidden="true"
    >
      <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2.4" />
      <path d="M15.5 15.5 21 21" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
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
        id="install"
        title="Put the app on your phone"
        hint="Its own icon, full screen, no browser bars"
        startOpen={open === 'install'}
      >
        <InstallSteps />
      </Fold>

      <Fold
        id="characters"
        title="Characters"
        hint="Tap one for how to run it"
        startOpen={open === 'characters' || scriptId !== undefined}
      >
        {scripts.map((advice) => (
          <Fold
            key={advice.scriptId}
            id={`characters-${advice.scriptId}`}
            title={getScript(advice.scriptId).name}
            startOpen={advice.scriptId === scriptId}
            nested
          >
            <ScriptCharacters scriptId={advice.scriptId} />
          </Fold>
        ))}
      </Fold>

      <Fold
        id="running"
        title="Running a good game"
        hint="A close finish, wrong info that fits, no tells, mistakes"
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

/** A script's characters and its Travellers, as pictures: tap one for how to run it. */
function ScriptCharacters({ scriptId }: { scriptId: string }) {
  const [reading, setReading] = useState<string | null>(null);
  const characters = getScript(scriptId).characterIds.map(getCharacter);
  const groups: Array<[string, string[]]> = [
    ...TEAMS.map(([team, heading]): [string, string[]] => [
      heading,
      characters.filter((c) => c.team === team).map((c) => c.id),
    ]),
    ['Travellers', [...(SCRIPT_TRAVELLERS[scriptId] ?? [])]],
  ];
  return (
    <>
      {groups.map(([heading, ids]) => (
        <section key={heading}>
          <h3 className="section-title">{heading}</h3>
          <div className="character-grid guide-grid">
            {ids.map((id) => (
              <button key={id} className="character-tile" onClick={() => setReading(id)}>
                <CharacterToken character={getCharacter(id)} size={46} />
                <span>{getCharacter(id).name}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
      {reading && (
        <Sheet label={getCharacter(reading).name} onClose={() => setReading(null)}>
          <CharacterDetails id={reading} header />
        </Sheet>
      )}
    </>
  );
}

/** A character found by a search: its name and what it means; tap for the rest. */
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

/**
 * Everything the guide says about a character: its ability, what it means for the game, how to
 * run it and the tricky cases. `header` adds its token and name (in a pop-up).
 */
export function CharacterDetails({ id, header = false }: { id: string; header?: boolean }) {
  const character = getCharacter(id);
  const guide = CHARACTER_GUIDE[id];
  return (
    <div className={`guide-character-details${header ? ' with-header' : ''}`}>
      {header && (
        <div className="guide-character-header">
          <CharacterToken character={character} size={56} />
          <h2>{character.name}</h2>
        </div>
      )}
      <p className="guide-ability">{character.ability}</p>
      {guide && (
        <>
          {header && <p className="muted guide-tip">{guide.tip}</p>}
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

/** An example bag: tap a character for what its sheet says it does. */
function ExampleBagView({ example }: { example: ExampleBag }) {
  const [reading, setReading] = useState<string | null>(null);
  const shown = reading ? getCharacter(reading) : null;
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
          <button key={id} className="guide-bag-token" onClick={() => setReading(id)}>
            <CharacterToken character={getCharacter(id)} size={36} />
            <span>
              {getCharacter(id).name}
              {id === 'drunk' && example.drunkBelieves && (
                <span className="muted"> (thinks: {getCharacter(example.drunkBelieves).name})</span>
              )}
            </span>
          </button>
        ))}
      </div>
      <p style={{ margin: 0 }}>{example.why}</p>
      <p className="muted" style={{ margin: 0 }}>
        <strong>Watch for:</strong> {example.watch}
      </p>
      {shown && (
        <Sheet label={shown.name} onClose={() => setReading(null)}>
          <div className="guide-character-details with-header">
            <div className="guide-character-header">
              <CharacterToken character={shown} size={56} />
              <h2>{shown.name}</h2>
            </div>
            <p className="guide-ability">{shown.ability}</p>
          </div>
        </Sheet>
      )}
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
