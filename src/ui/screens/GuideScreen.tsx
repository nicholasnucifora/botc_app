import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigation } from '../../app/navigation';
import { getCharacter } from '../../data/characters';
import {
  CHARACTER_TIPS,
  MAKING_A_BAG,
  RUNNING_A_GAME,
  SCRIPT_ADVICE,
  THE_GOAL,
  type AdviceSection,
  type ScriptAdvice,
} from '../../data/guide/advice';
import { TERMS, TERM_GROUPS } from '../../data/guide/terms';
import type { Team } from '../../data/schema';
import { getScript } from '../../data/scripts';
import { CharacterToken } from '../components/CharacterToken';
import { TermText } from '../components/Terms';

/**
 * The Storyteller's guide: the words, running a good game, and making a good bag (with a part for
 * each script). For anyone storytelling for the first time, or a script they haven't run before.
 * `open` opens one part: "words", "running", "bags", or a script's id.
 */
export function GuideScreen({ open }: { open?: string }) {
  const back = useNavigation((s) => s.back);
  return (
    <main className="screen">
      <header className="screen-header">
        <button className="back-button" onClick={back} aria-label="Back">
          ‹
        </button>
        <h1>Storyteller’s guide</h1>
      </header>
      <GuideContent {...(open && { open })} />
    </main>
  );
}

/** The guide over the screen you're on (the bag you're making stays as it is underneath). */
export function GuideOverlay({ open, onClose }: { open?: string; onClose: () => void }) {
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label="Storyteller’s guide">
      <div className="overlay-header">
        <h2 className="grow" style={{ margin: 0 }}>
          Storyteller’s guide
        </h2>
        <button className="icon-button" onClick={onClose} aria-label="Close">
          ✕
        </button>
      </div>
      <div className="overlay-body">
        <GuideContent {...(open && { open })} />
      </div>
    </div>
  );
}

function GuideContent({ open }: { open?: string }) {
  const scriptOpen = SCRIPT_ADVICE.some((a) => a.scriptId === open);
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
        <p className="muted">
          Dotted words around the app explain themselves: tap one (or hover over it, on a computer).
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
            <dl className="guide-terms">
              {TERMS.filter((t) => t.group === group.id).map((term) => (
                <div key={term.id}>
                  <dt>{term.word}</dt>
                  <dd>
                    {term.means}
                    {term.example && <span className="guide-example">{term.example}</span>}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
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
        hint="What to look out for, and each script"
        startOpen={open === 'bags' || scriptOpen}
        scrollTo={open === 'bags'}
      >
        {MAKING_A_BAG.map((section) => (
          <Advice key={section.title} section={section} />
        ))}
        <h3 className="section-title">Script by script</h3>
        {SCRIPT_ADVICE.map((advice) => (
          <Fold
            key={advice.scriptId}
            id={advice.scriptId}
            title={getScript(advice.scriptId).name}
            hint={advice.level}
            startOpen={open === advice.scriptId}
            nested
          >
            <ScriptPart advice={advice} />
          </Fold>
        ))}
      </Fold>

      <p className="muted" style={{ fontSize: '0.85rem', margin: 0 }}>
        Written for this app from the official rules, glossary and Storyteller advice on the{' '}
        <a
          href="https://wiki.bloodontheclocktower.com/Storyteller_Advice"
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

/** A part of the guide you tap to open. */
function Fold({
  id,
  title,
  hint,
  startOpen,
  scrollTo = startOpen,
  nested = false,
  children,
}: {
  id: string;
  title: string;
  hint?: string;
  startOpen: boolean;
  /** Scroll to it when the guide opens (default: if it starts open). */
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
          <li key={point}>
            <TermText text={point} scope="app" />
          </li>
        ))}
      </ul>
    </section>
  );
}

const TEAMS: ReadonlyArray<[Team, string]> = [
  ['townsfolk', 'Townsfolk'],
  ['outsider', 'Outsiders'],
  ['minion', 'Minions'],
  ['demon', 'Demons'],
];

/** One script: what it's like, what to watch for in a bag, a first bag, and every character. */
function ScriptPart({ advice }: { advice: ScriptAdvice }) {
  const characters = getScript(advice.scriptId).characterIds.map(getCharacter);
  return (
    <>
      <p style={{ margin: 0 }}>
        <TermText text={advice.about} scope="app" />
      </p>
      <ul className="guide-points">
        {advice.points.map((point) => (
          <li key={point}>
            <TermText text={point} scope="app" />
          </li>
        ))}
      </ul>
      {advice.firstBag && (
        <section>
          <h3 className="section-title">A first bag</h3>
          <div className="guide-bag">
            {advice.firstBag.characterIds.map((id) => (
              <span key={id} className="guide-bag-token">
                <CharacterToken character={getCharacter(id)} size={40} />
                <span>
                  {getCharacter(id).name}
                  {id === 'drunk' && advice.firstBag?.drunkBelieves && (
                    <span className="muted">
                      {' '}
                      (thinks: {getCharacter(advice.firstBag.drunkBelieves).name})
                    </span>
                  )}
                </span>
              </span>
            ))}
          </div>
          <p className="muted" style={{ margin: 0 }}>
            <TermText text={advice.firstBag.why} scope="app" />
          </p>
        </section>
      )}
      {TEAMS.map(([team, heading]) => (
        <section key={team}>
          <h3 className="section-title">{heading}</h3>
          <ul className="guide-characters">
            {characters
              .filter((c) => c.team === team && CHARACTER_TIPS[c.id])
              .map((c) => (
                <li key={c.id}>
                  <CharacterToken character={c} size={36} />
                  <span>
                    <strong>{c.name}</strong> <TermText text={CHARACTER_TIPS[c.id]!} scope="app" />
                  </span>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </>
  );
}
