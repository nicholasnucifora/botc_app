import { ReferenceEntry } from '../Reference';
import { Icon } from '../components/LineIcon';
import { DesignSwitch } from '../components/DesignSwitch';
import { useRedesign } from '../redesign';
import { useState } from 'react';
import { useNavigation } from '../../app/navigation';
import { getCharacter, NIGHT_SHEET } from '../../data/characters';
import { CHARACTER_GUIDE } from '../../data/guide/characters';
import { EXAMPLES } from '../../data/guide/characters/examples';
import { characterWiki, guideEdition, matchingJinxes } from '../../data/guide/characters/reference';
import { useScriptLibrary } from '../../app/scriptLibrary';
import { SCRIPT_LISTINGS } from '../../data/scripts';
import { characterJinxes, publicJinxes } from '../../engine/setup/jinxes';
import { JinxList } from '../components/JinxList';
import { CharacterToken } from '../components/CharacterToken';

/** Public reference only. Never consult the game, bag, or players to personalise an example. */
export function CharacterGuidePage({
  characterId: id,
  scriptId: sheet,
}: {
  characterId: string;
  scriptId?: string | undefined;
}) {
  const modern = useRedesign();
  const back = useNavigation((s) => s.back);
  const from = useNavigation((s) => s.stack.at(-2));
  const scriptId =
    sheet ??
    (from?.name === 'guide'
      ? (from.scriptId ?? from.open)
      : from?.name === 'script'
        ? from.scriptId
        : undefined);
  const character = getCharacter(id);
  if (modern)
    return (
      <main className="screen redesigned design-guide">
        <ReferenceEntry
          role={id}
          nav={
            <div className="guide-head">
              <button onClick={back}>
                <Icon name="back" size={17} />
                {from?.name === 'guide' ? 'Info' : 'Back'}
              </button>
              <h1 className="grow">{character.name}</h1>
              <DesignSwitch />
            </div>
          }
          jinxes={<JinxReference id={id} scriptId={scriptId} />}
        />
      </main>
    );
  const guide = CHARACTER_GUIDE[id]!;
  const example = EXAMPLES[id]!;
  const team = character.team.charAt(0).toUpperCase() + character.team.slice(1);
  const timing = [
    NIGHT_SHEET.firstNight.includes(id) && 'First night',
    NIGHT_SHEET.otherNight.includes(id) && 'Other nights',
  ].filter(Boolean);
  const tokens = [...new Set([...character.reminders, ...(character.remindersGlobal ?? [])])];
  return (
    <main className="screen role-guide">
      <header className="screen-header">
        <button className="back-button" onClick={back} aria-label="Back">
          ‹
        </button>
        <div className="grow">
          <div className="section-title">
            {team} · {guideEdition(character)}
          </div>
          <h1>{character.name}</h1>
        </div>
        <CharacterToken character={character} size={58} tight />
        <DesignSwitch />
      </header>
      <div className="role-intro">
        <p className="guide-ability">{character.ability}</p>
        <p>{guide.tip}</p>
      </div>
      <section>
        <h2>How to run it</h2>
        <ol>
          {guide.run.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ol>
      </section>
      <section className="card role-case">
        <h2>At the table</h2>
        <strong>{example.situation}</strong>
        <p>{example.ruling}</p>
      </section>
      <section>
        <h2>What to watch for</h2>
        <ul>
          {guide.edge.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </section>
      {id !== 'djinn' && (timing.length > 0 || tokens.length > 0) && (
        <section className="role-reference">
          {timing.length > 0 && (
            <div>
              <h3 className="section-title">Night sheet</h3>
              {timing.join(' · ')}
            </div>
          )}
          {tokens.length > 0 && (
            <div>
              <h3 className="section-title">Reminder tokens</h3>
              {tokens.join(' · ')}
            </div>
          )}
        </section>
      )}
      <JinxReference id={id} scriptId={scriptId} />
      <a
        className="card guide-link"
        href={characterWiki(character)}
        target="_blank"
        rel="noreferrer"
      >
        <span className="grow">
          <strong>{character.name} on the official wiki</strong>
          <span className="action-hint">Opens in your browser · Internet required</span>
        </span>
        <span aria-hidden="true">↗</span>
      </a>
    </main>
  );
}

/** A local example, kept completely separate from the game's actual sheet. */
function EditionPreview() {
  const [selected, setSelected] = useState<string[]>([]);
  const editions = SCRIPT_LISTINGS.flatMap(({ script }) => (script ? [script] : []));
  const pairs = publicJinxes(...editions.filter((s) => selected.includes(s.id)));
  return (
    <details className="card jinx-preview">
      <summary>Preview a mix of editions</summary>
      <p>Combine whole sheets to see which rules would apply. This won’t change your game.</p>
      <div className="chip-row">
        {editions.map((s) => {
          const picked = selected.includes(s.id);
          return (
            <button
              key={s.id}
              className={picked ? 'chip selected' : 'chip'}
              aria-pressed={picked}
              onClick={() =>
                setSelected(picked ? selected.filter((id) => id !== s.id) : [...selected, s.id])
              }
            >
              {s.name}
            </button>
          );
        })}
      </div>
      <p aria-live="polite">
        {!selected.length
          ? 'Choose an edition to begin.'
          : pairs.length === 0
            ? 'No jinxes. Try adding another edition.'
            : `${pairs.length} automatic jinx${pairs.length === 1 ? '' : 'es'} on this mix`}
      </p>
      {pairs.length > 0 && <JinxList pairs={pairs} />}
    </details>
  );
}

function JinxReference({ id, scriptId }: { id: string; scriptId: string | undefined }) {
  const [query, setQuery] = useState('');
  const [all, setAll] = useState(false);
  const library = useScriptLibrary();
  const pairs = characterJinxes(id);
  if (!pairs.length) return null;
  const djinn = id === 'djinn';
  const script =
    SCRIPT_LISTINGS.find((s) => s.id === scriptId)?.script ??
    library?.find((s) => s.id === scriptId);
  const current = script ? publicJinxes(script).filter((pair) => pairs.includes(pair)) : [];
  const matches = matchingJinxes(id, query);
  const visible = all ? matches : matches.slice(0, 4);
  return (
    <section className="role-jinxes">
      <h2>{djinn ? 'Automatic jinxes' : 'Djinn rules'}</h2>
      {script && (djinn || current.length > 0) && (
        <div className="notice info">
          <strong>{script.name}</strong>
          {current.length ? (
            <JinxList pairs={current} />
          ) : (
            <p>No jinxes on this sheet. The Djinn adds no rule here.</p>
          )}
        </div>
      )}
      {djinn && <EditionPreview />}
      {djinn && <h2>Look up a jinx</h2>}
      <p>
        {djinn
          ? 'Search all official pairs by one or both names.'
          : 'Read these rules only when both characters are on the public sheet.'}
      </p>
      {pairs.length > 4 && (
        <input
          className="text-input"
          type="search"
          aria-label="Find a jinx by character"
          placeholder={djinn ? 'Try Spy or Spy Magician' : 'Find a character'}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setAll(false);
          }}
        />
      )}
      {matches.length ? (
        <JinxList pairs={visible} />
      ) : (
        <p className="muted">No matching pair. Check the names or try just one.</p>
      )}
      {matches.length > 4 && (
        <button onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : `Show all ${matches.length} pairs`}
        </button>
      )}
    </section>
  );
}
