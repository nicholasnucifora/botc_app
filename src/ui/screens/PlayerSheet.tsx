import { SheetAdvice } from '../components/SheetSizes';
import { useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useNavigation } from '../../app/navigation';
import { viewingOnly } from '../../app/hostSession';
import { store } from '../../app/persistence/db';
import { getCharacter } from '../../data/characters';
import type { Script } from '../../data/scripts';
import { sheetFragment, readHandout, scriptFile } from '../../data/scripts/custom';
import { sheetTeams, sheetLabels, sheetSizes, sizeLabel } from '../../engine/setup/sheets';
import { publicJinxes } from '../../engine/setup/jinxes';
import { CharacterToken } from '../components/CharacterToken';
import './scripts.css';

export function SheetActions({ script, archived }: { script: Script; archived: boolean }) {
  const back = useNavigation((s) => s.back);
  const navigate = useNavigation((s) => s.navigate);
  const [copied, setCopied] = useState(false);
  const [fallback, show] = useState(false);
  const [error, fail] = useState(false);
  const custom = script.id.startsWith('custom-');
  const sizes = custom && !viewingOnly() ? sheetSizes(script) : [];
  const link = location.origin + location.pathname + '?player-sheet' + sheetFragment(script);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      show(true);
    }
  };
  const archive = async () => {
    try {
      await store.putScript({ ...script, archived: !archived });
      back();
    } catch {
      fail(true);
    }
  };
  return (
    <>
      <section className="card sheet-actions">
        <h2 className="section-title">Player sheet</h2>
        <p>
          Print one per player, save a PDF or send the link. Everyone sees the possible characters
          and any Djinn rules. The bag stays secret.
        </p>
        <div className="script-actions">
          <button className="primary" onClick={() => window.print()}>
            Print or save PDF
          </button>
          <button onClick={() => void copy()}>{copied ? 'Link copied' : 'Copy player link'}</button>
        </div>
        {fallback && (
          <input
            aria-label="Player link"
            readOnly
            value={link}
            onFocus={(e) => e.currentTarget.select()}
          />
        )}
        <div className="sheet-links">
          <a href={link} target="_blank" rel="noopener noreferrer">
            Preview as a player ↗
          </a>
          <a
            href={'data:application/json;charset=utf-8,' + encodeURIComponent(scriptFile(script))}
            download={script.name + '.json'}
          >
            Download script JSON
          </a>
        </div>
      </section>
      {!viewingOnly() && (
        <section className="script-tools">
          {custom && (
            <>
              <p>Standard bags for {sizeLabel(sizes)} players, plus Travellers.</p>
              <SheetAdvice script={script} sizes={sizes} />
            </>
          )}
          <button
            className="link-button"
            onClick={() => navigate({ name: 'scriptBuilder', from: script.id })}
          >
            {custom ? 'Edit as a new copy' : 'Build a script from this edition'}
          </button>
          {custom && (
            <button className="link-button" onClick={() => void archive()}>
              {archived ? 'Restore to Home' : 'Archive script'}
            </button>
          )}
          {error && <p role="alert">Couldn’t update this sheet. Try again.</p>}
        </section>
      )}
      {createPortal(
        <div className="print-only">
          <PlayerSheet script={script} />
        </div>,
        document.body,
      )}
    </>
  );
}

function listenForSheetChange(refresh: () => void) {
  window.addEventListener('hashchange', refresh);
  return () => window.removeEventListener('hashchange', refresh);
}
export function PublicHandout() {
  const script = readHandout(useSyncExternalStore(listenForSheetChange, () => location.hash));
  return script ? (
    <main className="public-handout">
      <button onClick={() => window.print()}>Print or save PDF</button>
      <PlayerSheet script={script} />
    </main>
  ) : (
    <main className="screen">
      <h1>Sheet unavailable</h1>
      <p>Ask the Storyteller for a fresh player link.</p>
    </main>
  );
}

function PlayerSheet({ script }: { script: Script }) {
  const pairs = publicJinxes(script);
  const chars = script.characterIds.map(getCharacter);
  const good = chars.filter((c) => c.team === 'townsfolk').length;
  // Keep each heading with the whole team on a typical four-group handout.
  const split = good >= 11 && good <= 14 && chars.length - good + pairs.length <= 13;
  return (
    <article className="player-paper">
      <header>
        <div>
          <small>Blood on the Clocktower · Player sheet</small>
          <h1>{script.name}</h1>
        </div>
        <img src={import.meta.env.BASE_URL + 'ccc-logo.png'} alt="Community Created Content" />
      </header>
      <div className={split ? 'paper-roles paper-columns' : 'paper-roles'}>
        {sheetTeams.map((team) => {
          const roles = chars.filter((c) => c.team === team);
          if (!roles.length) return null;
          return (
            <section
              key={team}
              className={team === 'minion' || team === 'demon' ? 'paper-evil' : ''}
            >
              <h2>
                {sheetLabels[team]} <span>{roles.length}</span>
              </h2>
              {roles.map((c) => (
                <div className="paper-role" key={c.id}>
                  <CharacterToken character={c} size="var(--art)" tight />
                  <div>
                    <strong>{c.name}</strong>
                    <p>{c.ability}</p>
                  </div>
                </div>
              ))}
            </section>
          );
        })}
        {pairs.length > 0 && (
          <section>
            <h2>Djinn rules</h2>
            {pairs.map(({ first, second, reason }) => (
              <div className="paper-role" key={first.id + '-' + second.id}>
                <div>
                  <strong>
                    {first.name} + {second.name}
                  </strong>
                  <p>{reason}</p>
                </div>
              </div>
            ))}
          </section>
        )}
        <footer>
          * Except the first night. &nbsp; Characters and artwork © The Pandemonium Institute.
          Unofficial fan sheet.
        </footer>
      </div>
    </article>
  );
}
