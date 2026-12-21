import { useState } from 'react';
import { useNavigation } from '../../app/navigation';
import { getCharacter, NIGHT_SHEET } from '../../data/characters';
import { CHARACTER_GUIDE } from '../../data/guide/characters';
import { EXAMPLES } from '../../data/guide/characters/examples';
import { characterWiki, guideEdition, matchingJinxes } from '../../data/guide/characters/reference';
import { SCRIPT_LISTINGS } from '../../data/scripts';
import { characterJinxes, publicJinxes, type JINXES } from '../../engine/setup/jinxes';
import { CharacterToken } from '../components/CharacterToken';

/** Public reference only. Never consult the game, bag, or players to personalise an example. */
export function CharacterGuidePage({ characterId: id }: { characterId: string }) {
  const back = useNavigation((s) => s.back);
  const from = useNavigation((s) => s.stack.at(-2));
  const scriptId =
    from?.name === 'guide'
      ? (from.scriptId ?? from.open)
      : from?.name === 'script'
        ? from.scriptId
        : undefined;
  const character = getCharacter(id);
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

function JinxList({ pairs }: { pairs: typeof JINXES }) {
  return (
    <ul className="jinx-list">
      {pairs.map(({ first, second, reason }) => (
        <li key={first.id + '-' + second.id}>
          <div className="jinx-pair">
            {[first, second].map((c) => (
              <span key={c.id}>
                <CharacterToken character={c} size={24} tight />
                {c.name}
              </span>
            ))}
          </div>
          {reason}
        </li>
      ))}
    </ul>
  );
}

function JinxReference({ id, scriptId }: { id: string; scriptId: string | undefined }) {
  const [query, setQuery] = useState('');
  const [all, setAll] = useState(false);
  const pairs = characterJinxes(id);
  if (!pairs.length) return null;
  const djinn = id === 'djinn';
  const script = SCRIPT_LISTINGS.find((s) => s.id === scriptId)?.script;
  const current = script ? publicJinxes(script).filter((pair) => pairs.includes(pair)) : [];
  const matches = matchingJinxes(id, query);
  const visible = all ? matches : matches.slice(0, 4);
  return (
    <section className="role-jinxes">
      <h2>{djinn ? 'Look up a jinx' : 'Djinn rules'}</h2>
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
