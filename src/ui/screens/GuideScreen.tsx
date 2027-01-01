import { DesignSwitch } from '../components/DesignSwitch';
import { useRedesign } from '../redesign';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useGameStore } from '../../app/gameStore';
import { gameScript } from '../../engine/setup/bootlegger';
import { SheetAdditions } from '../components/Bootlegger';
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
import { CHARACTER_GUIDE, GUIDE_GROUPS, OTHER_CHARACTER_IDS } from '../../data/guide/characters';
import { matchesAppInfo, searchGuide, type GuideHit } from '../../data/guide/search';
import { TERMS } from '../../data/guide/terms';
import type { Team } from '../../data/schema';
import { useScriptLibrary } from '../../app/scriptLibrary';
import { Reference, type Browse } from '../Reference';
import { editions } from '../../data/scripts/custom';
import { getScript, scriptIcon } from '../../data/scripts';
import { CharacterToken } from '../components/CharacterToken';
import { InstallSteps } from '../components/InstallSteps';
import { AppInfo } from './About';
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

  const modern = useRedesign();
  const [browse, setBrowse] = useState<Browse>(() => ({
    group:
      open === 'app'
        ? 'app'
        : open === 'install'
          ? 'links'
          : open === 'running'
            ? 'run'
            : open === 'characters'
              ? 'characters'
              : open === 'bags' || SCRIPT_ADVICE.some((a) => a.scriptId === open)
                ? 'bags'
                : 'script',
    query: '',
  }));
  const query = browse.query;
  const setQuery = (query: string) => setBrowse({ ...browse, query });
  const source = useNavigation((s) => s.stack.at(-2));
  const game = useGameStore((s) => s.state);
  const navigate = useNavigation((s) => s.navigate);
  const library = useScriptLibrary();
  const current =
    source &&
    (source.name === 'game' || source.name === 'setup') &&
    game?.id === source.gameId &&
    game.scriptId === scriptId
      ? game
      : null;
  const catalog = [...editions, ...(library ?? [])].map((script) => ({
    script,
    icon: scriptIcon(script),
  }));
  const script = current
    ? gameScript(current)
    : (catalog.find((c) => c.script.id === scriptId)?.script ?? editions[0]!);
  useEffect(() => {
    if (modern && open && SCRIPT_ADVICE.some((a) => a.scriptId === open))
      document.getElementById('guide-' + open)?.scrollIntoView();
  }, [modern, open]);
  if (modern)
    return (
      <main className="screen redesigned design-guide">
        <Reference
          state={browse}
          change={(next, scroll = true) => {
            setBrowse(next);
            if (scroll) window.scrollTo(0, 0);
          }}
          script={script}
          catalog={catalog}
          read={(characterId) => navigate({ name: 'characterGuide', characterId })}
          back={back}
          origin={source?.name === 'game' ? 'Game' : source?.name === 'home' ? 'Home' : 'Back'}
          toolbar={<DesignSwitch />}
          appInfo={<AppInfo />}
          extra={
            current?.bootlegger &&
            current.bootlegger.rules.length + current.bootlegger.characterIds.length > 0 && (
              <SheetAdditions script={script} extra={current.bootlegger} />
            )
          }
        />
      </main>
    );

  return (
    <main className="screen">
      <header className="screen-header">
        <button className="back-button" onClick={back} aria-label="Back">
          ‹
        </button>
        <h1 className="grow">Storyteller’s guide</h1>
        <DesignSwitch />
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
  const source = useNavigation((s) => s.stack.at(-2));
  const game = useGameStore((s) => s.state);
  const current =
    source &&
    (source.name === 'game' || source.name === 'setup') &&
    game?.id === source.gameId &&
    game.scriptId === scriptId
      ? game
      : null;
  const library = useScriptLibrary();
  const custom = current?.customScript
    ? gameScript(current)
    : library?.find((s) => s.id === scriptId);
  const scriptBags = SCRIPT_ADVICE.some((a) => a.scriptId === open);
  // The game's script first, then the rest.
  const scripts = [
    ...SCRIPT_ADVICE.filter((a) => a.scriptId === scriptId),
    ...SCRIPT_ADVICE.filter((a) => a.scriptId !== scriptId),
  ];
  return (
    <>
      {current?.bootlegger &&
        current.bootlegger.rules.length + current.bootlegger.characterIds.length > 0 && (
          <SheetAdditions script={gameScript(current)} extra={current.bootlegger} />
        )}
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
        id="app"
        title="Phone tips & app info"
        startOpen={open === 'app'}
        scrollTo={open === 'app'}
      >
        <AppInfo />
      </Fold>

      <Fold
        id="characters"
        title="Characters"
        hint="Tap a token for a quick summary or open its full guide"
        startOpen={open === 'characters' || scriptId !== undefined}
      >
        {custom && (
          <Fold id={'characters-' + custom.id} title={custom.name} startOpen nested>
            <CharactersByTeam ids={custom.characterIds} />
          </Fold>
        )}
        {scripts.map((advice) => (
          <Fold
            key={advice.scriptId}
            id={`characters-${advice.scriptId}`}
            title={getScript(advice.scriptId).name}
            startOpen={advice.scriptId === scriptId}
            nested
          >
            <CharactersByTeam
              ids={
                (current?.scriptId === advice.scriptId
                  ? gameScript(current)
                  : getScript(advice.scriptId)
                ).characterIds
              }
            />
          </Fold>
        ))}
        {GUIDE_GROUPS.map(({ id, title, characterIds }) => (
          <Fold
            key={id}
            id={`characters-${id}`}
            title={title}
            {...(id === 'travellers' && {
              hint: 'For anyone joining late or leaving early, in any game',
            })}
            startOpen={false}
            nested
          >
            <CharacterPictures groups={[[null, characterIds]]} />
          </Fold>
        ))}
        <Fold
          id="characters-other"
          title="Other characters"
          hint="Townsfolk, Outsiders, Minions and Demons outside the three scripts"
          startOpen={false}
          nested
        >
          <CharactersByTeam ids={OTHER_CHARACTER_IDS} />
        </Fold>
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

/** What a search finds: one list, best first. Tap a character for everything about it. */
function SearchResults({ query }: { query: string }) {
  const hits = useMemo(() => searchGuide(query), [query]);
  const [reading, setReading] = useState<string | null>(null);
  const appMatch = matchesAppInfo(query);
  if (hits.length === 0 && !appMatch) {
    return (
      <p className="muted" style={{ margin: 0 }}>
        Nothing found for “{query.trim()}”.
      </p>
    );
  }
  return (
    <>
      <ul className="guide-results">
        {appMatch && (
          <li>
            <Fold id="app" title="Phone tips & app info" startOpen={false}>
              <AppInfo />
            </Fold>
          </li>
        )}
        {hits.map((hit) => (
          <li
            key={hitKey(hit)}
            className={hit.kind === 'example' ? 'guide-result' : 'card guide-result'}
          >
            <Result hit={hit} onCharacter={setReading} />
          </li>
        ))}
      </ul>
      {reading && (
        <Sheet label={getCharacter(reading).name} onClose={() => setReading(null)}>
          <CharacterDetails id={reading} />
        </Sheet>
      )}
    </>
  );
}

const hitKey = (hit: GuideHit) =>
  `${hit.kind}:${
    hit.kind === 'word'
      ? hit.termId
      : hit.kind === 'character'
        ? hit.characterId
        : hit.kind === 'advice'
          ? hit.title
          : hit.example.title
  }`;

function Result({ hit, onCharacter }: { hit: GuideHit; onCharacter: (id: string) => void }) {
  switch (hit.kind) {
    case 'word': {
      const term = TERMS.find((t) => t.id === hit.termId)!;
      return (
        <>
          <strong>{term.word}</strong>
          <p style={{ margin: 0 }}>{term.means}</p>
          {term.example && <p className="guide-example">{term.example}</p>}
        </>
      );
    }
    case 'character': {
      const character = getCharacter(hit.characterId);
      return (
        <button className="guide-result-character" onClick={() => onCharacter(character.id)}>
          <CharacterToken character={character} size={44} />
          <span className="grow">
            <strong>{character.name}</strong>
            <span className="action-hint">{character.ability}</span>
          </span>
          <span className="muted" aria-hidden="true">
            ›
          </span>
        </button>
      );
    }
    case 'advice':
      return <Advice section={hit} />;
    case 'example':
      return <ExampleBagView example={hit.example} />;
  }
}

const TEAMS: ReadonlyArray<[Team, string]> = [
  ['townsfolk', 'Townsfolk'],
  ['outsider', 'Outsiders'],
  ['minion', 'Minions'],
  ['demon', 'Demons'],
];

/** Keep each script in script order and other characters in alphabetical order. */
function CharactersByTeam({ ids }: { ids: readonly string[] }) {
  const characters = ids.map(getCharacter);
  return (
    <CharacterPictures
      groups={TEAMS.map(([team, heading]) => [
        heading,
        characters.filter((c) => c.team === team).map((c) => c.id),
      ])}
    />
  );
}

/** Characters as pictures with their names, in groups: tap one for everything about it. */
function CharacterPictures({
  groups,
}: {
  groups: ReadonlyArray<readonly [heading: string | null, ids: readonly string[]]>;
}) {
  const [reading, setReading] = useState<string | null>(null);
  return (
    <>
      {groups.map(([heading, ids]) => (
        <section key={heading ?? 'all'}>
          {heading && <h3 className="section-title">{heading}</h3>}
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
          <CharacterDetails id={reading} />
        </Sheet>
      )}
    </>
  );
}

/** One short stop for search, the picture grid, example bags and the script overview. */
export function CharacterDetails({ id, onRead }: { id: string; onRead?: () => void }) {
  const navigate = useNavigation((s) => s.navigate);
  const character = getCharacter(id);
  const guide = CHARACTER_GUIDE[id];
  return (
    <div className="guide-character-details with-header">
      <div className="guide-character-header">
        <CharacterToken character={character} size={56} />
        <div>
          <h2>{character.name}</h2>
          <span className="muted">
            {character.team.charAt(0).toUpperCase() + character.team.slice(1)}
          </span>
        </div>
      </div>
      <p className="guide-ability">{character.ability}</p>
      {guide && <p className="muted guide-tip">{guide.tip}</p>}
      <button
        className="row"
        onClick={onRead ?? (() => navigate({ name: 'characterGuide', characterId: id }))}
      >
        <strong className="grow" style={{ textAlign: 'left' }}>
          Full character guide
        </strong>
        <span aria-hidden="true">›</span>
      </button>
    </div>
  );
}

/** An example bag: tap a character for what its sheet says it does. */
function ExampleBagView({ example }: { example: ExampleBag }) {
  const [reading, setReading] = useState<string | null>(null);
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
      {reading && (
        <Sheet label={getCharacter(reading).name} onClose={() => setReading(null)}>
          <CharacterDetails id={reading} />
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
