import { SheetAdvice } from '../components/SheetSizes';
import { useState } from 'react';
import { currentHost } from '../../app/hosts';
import { newId } from '../../app/ids';
import { useNavigation } from '../../app/navigation';
import { store } from '../../app/persistence/db';
import { useScriptLibrary } from '../../app/scriptLibrary';
import { getCharacter } from '../../data/characters';
import {
  editions,
  playableIds,
  customScriptSchema,
  sheetName,
  type LibrarySheet,
} from '../../data/scripts/custom';
import {
  sheetTeams,
  sheetLabels,
  standardTargets,
  sheetSizes,
  sizeLabel,
} from '../../engine/setup/sheets';
import { bagCounts } from '../../engine/setup/counts';
import { publicJinxes } from '../../engine/setup/jinxes';
import { CharacterGrid } from '../components/CharacterGrid';
import { JinxList } from '../components/JinxList';
import './scripts.css';

const characters = sheetTeams.flatMap((team) =>
  playableIds
    .map(getCharacter)
    .filter((c) => c.team === team)
    .sort((a, b) => a.name.localeCompare(b.name)),
);

export function ScriptBuilder({ from }: { from: string | undefined }) {
  const library = useScriptLibrary();
  if (!library) return <main className="screen">Loading scripts…</main>;
  const source = [...editions, ...library].find((s) => s.id === from);
  return <Builder initial={source?.characterIds ?? []} library={library} />;
}

function Builder({ initial, library }: { initial: string[]; library: LibrarySheet[] }) {
  const back = useNavigation((s) => s.back);
  const replace = useNavigation((s) => s.replace);
  const [name, rename] = useState('');
  const [selected, pick] = useState(initial);
  const [team, change] = useState<(typeof sheetTeams)[number]>('townsfolk');
  const [review, show] = useState(false);
  const [edition, filter] = useState('');
  const [search, find] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState('');
  const [id] = useState(() => 'custom-' + newId());
  const ids = characters.filter((c) => selected.includes(c.id)).map((c) => c.id);
  const sheet = { id, name, characterIds: ids };
  const counts = bagCounts(ids);
  const sizes = sheetSizes(sheet);
  const pairs = publicJinxes(sheet);
  const source = editions.find((s) => s.id === edition);
  const query = search.trim().toLowerCase();
  const choices = characters.filter((c) =>
    review
      ? ids.includes(c.id)
      : (!source || source.characterIds.includes(c.id)) &&
        (query ? c.name.toLowerCase().includes(query) : c.team === team),
  );
  const duplicate = library.some((s) => s.name.toLowerCase() === name.trim().toLowerCase());
  const issue = duplicate
    ? 'That name is already used here. Give this version a different name.'
    : name.trim() && !sheetName.safeParse(name).success
      ? 'Choose a different name from the three editions.'
      : '';
  const save = async () => {
    const result = customScriptSchema.safeParse(sheet);
    if (!result.success || !sizes.length || issue || busy) return;
    setBusy(true);
    try {
      await store.putScript({ ...result.data, archived: false });
      replace({ name: 'script', scriptId: id });
    } catch {
      fail('Couldn’t save the script on this device. Try again.');
      setBusy(false);
    }
  };
  return (
    <main className="screen builder">
      <header className="screen-header">
        <button className="back-button" onClick={back} aria-label="Back">
          ‹
        </button>
        <h1>New script</h1>
      </header>
      <label className="script-name">
        Script name
        <input
          type="text"
          value={name}
          maxLength={60}
          onChange={(e) => rename(e.target.value)}
          placeholder="Name your sheet"
        />
      </label>
      {issue && <p role="alert">{issue}</p>}
      <p className="script-hint">
        {currentHost()?.name ?? 'This device only'} · Choose the possible characters. You’ll make
        the secret bag separately.
      </p>
      {!selected.length && (
        <div className="script-starters">
          <strong>Start with an edition or pick your own</strong>
          <div className="chip-row">
            {editions.map((s) => (
              <button
                key={s.id}
                className="chip"
                onClick={() => {
                  pick(s.characterIds);
                  show(true);
                }}
              >
                {s.name}
              </button>
            ))}
          </div>
        </div>
      )}
      <div className="builder-sticky">
        <div className="script-tabs">
          {sheetTeams.map((t) => (
            <button
              key={t}
              aria-pressed={!review && !query && team === t}
              onClick={() => {
                change(t);
                show(false);
                find('');
                window.scrollTo(0, 0);
              }}
            >
              <span>{sheetLabels[t]}</span>
              <b>{counts[t]}</b> / {standardTargets[t]}
            </button>
          ))}
        </div>
        <div className="script-actions">
          <button
            aria-pressed={review}
            onClick={() => {
              show(!review);
              window.scrollTo(0, 0);
            }}
          >
            {review ? 'Keep picking' : 'Review (' + ids.length + ')'}
          </button>
          <button
            className="primary"
            onClick={() => void save()}
            disabled={!sizes.length || !!issue || !name.trim() || busy}
          >
            Save sheet
          </button>
        </div>
        <div className="script-hint" aria-live="polite">
          {sizes.length
            ? 'Standard bags for ' + sizeLabel(sizes) + ' players, plus Travellers.'
            : !counts.townsfolk || !counts.minion || !counts.demon
              ? 'Include Townsfolk, a Minion and a Demon.'
              : 'No standard bag fits yet. Try adding more good characters or a Minion without a setup change.'}
        </div>
      </div>
      <SheetAdvice script={sheet} sizes={sizes} />
      {error && <p role="alert">{error}</p>}
      {review ? (
        <>
          <h2 className="section-title">
            {name.trim() || 'Your sheet'} · {ids.length} characters
          </h2>
          <p className="script-hint">
            Tap any character to remove it. Add Travellers, Fabled and Loric when setting up a game.
          </p>
          {pairs.length > 0 && (
            <section className="card">
              <h2 className="section-title">Djinn · Read these rules to everyone</h2>
              <JinxList pairs={pairs} />
            </section>
          )}
        </>
      ) : (
        <>
          <p className="script-hint">
            The targets above are suggestions. For 5–6 players, try 6 Townsfolk, 2 Outsiders, 2
            Minions and 1 or 2 Demons.
          </p>
          <div className="script-filters">
            <input
              type="search"
              aria-label="Search all teams"
              placeholder="Find a role"
              value={search}
              onChange={(e) => find(e.target.value)}
            />
            <select aria-label="Edition" value={edition} onChange={(e) => filter(e.target.value)}>
              <option value="">All editions</option>
              {editions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </>
      )}
      {choices.length ? (
        <CharacterGrid
          choices={choices.map((character) => ({
            character,
            selected: ids.includes(character.id),
          }))}
          onPick={(c) => pick(ids.includes(c.id) ? ids.filter((i) => i !== c.id) : [...ids, c.id])}
        />
      ) : (
        <p>{review ? 'No characters picked yet.' : 'No characters match those filters.'}</p>
      )}
    </main>
  );
}
