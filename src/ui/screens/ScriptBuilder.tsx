import { DesignSwitch } from '../components/DesignSwitch';
import { useState } from 'react';
import { currentHost } from '../../app/hosts';
import { newId } from '../../app/ids';
import { useNavigation } from '../../app/navigation';
import { store } from '../../app/persistence/db';
import { useScriptLibrary } from '../../app/scriptLibrary';
import { findCharacter, getCharacter } from '../../data/characters';
import type { Script } from '../../data/scripts';
import {
  editions,
  playableIds,
  librarySheetSchema,
  sheetAuthor,
  sheetName,
  unsupportedIds,
  type LibrarySheet,
} from '../../data/scripts/custom';
import { sheetTeams, sheetSizes, sizeLabel } from '../../engine/setup/sheets';
import { publicJinxes } from '../../engine/setup/jinxes';
import { CharacterGrid } from '../components/CharacterGrid';
import { JinxList } from '../components/JinxList';
import { Sheet } from '../components/Sheet';
import { SheetAdvice } from '../components/SheetSizes';
import { MissingRoles, RoleSections, RoleCount, type SheetTeam } from './RoleSections';
import { ImportSheet } from './ScriptTransfer';
import './scripts.css';

const characters = playableIds.map(getCharacter).sort((a, b) => a.name.localeCompare(b.name));

export function ScriptBuilder({
  from,
  importing,
}: {
  from: string | undefined;
  importing: boolean;
}) {
  const library = useScriptLibrary(true);
  if (!library) return <main className="screen">Loading scripts…</main>;
  const source = [...editions, ...library].find((s) => s.id === from);
  return <Builder initial={source} library={library} importing={importing} />;
}

function Builder({
  initial,
  library,
  importing,
}: {
  initial: Script | undefined;
  library: LibrarySheet[];
  importing: boolean;
}) {
  const back = useNavigation((s) => s.back);
  const replace = useNavigation((s) => s.replace);
  const [id] = useState(() => 'custom-' + newId());
  const [name, rename] = useState('');
  const [author, credit] = useState(
    initial?.id.startsWith('custom-') ? (initial.author ?? '') : '',
  );
  const [ids, pick] = useState(initial?.characterIds ?? []);
  const [team, change] = useState<SheetTeam | null>(null);
  const [upload, showImport] = useState(importing);
  const [busy, setBusy] = useState(false);
  const [error, fail] = useState('');
  const sheet = { id, name, characterIds: ids, ...(author.trim() && { author: author.trim() }) };
  const missing = unsupportedIds(sheet).length > 0;
  const sizes = missing ? [] : sheetSizes(sheet);
  const pairs = missing ? [] : publicJinxes(sheet);
  const duplicate = library.some((s) => s.name.toLowerCase() === name.trim().toLowerCase());
  const issue = duplicate
    ? 'That name is already used here. Give this version a different name.'
    : name.trim() && !sheetName.safeParse(name).success
      ? 'Use a name up to 60 characters, different from the three editions.'
      : author.trim() && !sheetAuthor.safeParse(author).success
        ? 'Use one line of up to 60 characters for the author.'
        : '';
  const result = librarySheetSchema.safeParse({
    ...sheet,
    archived: false,
    ...(missing && { imported: true }),
  });
  const canSave = result.success && !issue && (missing || sizes.length > 0) && !busy;
  const save = async () => {
    if (!result.success || !canSave) return;
    setBusy(true);
    try {
      await store.putScript(result.data);
      replace({ name: 'script', scriptId: id });
    } catch {
      fail('Couldn’t save this sheet. Try again.');
      setBusy(false);
    }
  };
  const remove = (role: string) => pick(ids.filter((i) => i !== role));
  return (
    <main className="screen folio builder">
      <header className="screen-header builder-bar">
        <button className="back-button" onClick={back} aria-label="Back">
          ‹
        </button>
        <h1>New script</h1>
        <button disabled={busy} onClick={() => showImport(true)}>
          Import
        </button>
        <button
          className="primary"
          disabled={!canSave || upload || !!team}
          onClick={() => void save()}
        >
          Save sheet
        </button>
        <DesignSwitch />
      </header>
      <div className="folio-title">
        <input
          type="text"
          aria-label="Script name"
          placeholder="Name your script"
          value={name}
          maxLength={60}
          onChange={(e) => rename(e.target.value)}
        />
        <label>
          by{' '}
          <input
            type="text"
            aria-label="Author"
            placeholder="Author (optional)"
            value={author}
            maxLength={60}
            onChange={(e) => credit(e.target.value)}
          />
        </label>
      </div>
      {(issue || error) && (
        <p role="alert" className="unavailable">
          {issue || error}
        </p>
      )}
      <div className="script-hint" aria-live="polite">
        {currentHost()?.name ?? 'This device only'} ·{' '}
        {missing
          ? 'Save for later'
          : sizes.length
            ? sizeLabel(sizes) + ' players, plus Travellers'
            : ids.length
              ? 'Add enough characters for a standard bag. Include a Minion and a Demon.'
              : 'Choose a team below or start with an edition.'}
      </div>
      {!ids.length && (
        <div className="chip-row">
          {editions.map((s) => (
            <button className="chip" key={s.id} onClick={() => pick(s.characterIds)}>
              {s.name}
            </button>
          ))}
        </div>
      )}
      <MissingRoles script={sheet} onRemove={remove} />
      <RoleSections script={sheet} add={change} remove={remove} />
      {sizes.length > 0 && <SheetAdvice script={sheet} sizes={sizes} />}
      {pairs.length > 0 && (
        <section className="card">
          <h2 className="section-title">Djinn · Read these rules to everyone</h2>
          <JinxList pairs={pairs} />
        </section>
      )}
      {team && (
        <Picker
          initial={team}
          ids={ids}
          toggle={(role) => (ids.includes(role) ? remove(role) : pick([...ids, role]))}
          close={() => change(null)}
        />
      )}
      {upload && (
        <ImportSheet
          replace={!!(ids.length || name || author)}
          close={() => showImport(false)}
          load={(draft) => {
            rename(draft.name);
            credit(draft.author);
            pick(draft.characterIds);
            fail('');
            showImport(false);
            window.scrollTo(0, 0);
          }}
        />
      )}
    </main>
  );
}

function Picker({
  initial,
  ids,
  toggle,
  close,
}: {
  initial: SheetTeam;
  ids: string[];
  toggle: (id: string) => void;
  close: () => void;
}) {
  const [team, change] = useState(initial);
  const [edition, filter] = useState('');
  const [search, find] = useState('');
  const source = editions.find((s) => s.id === edition);
  const query = search.trim().toLowerCase();
  const choices = characters.filter(
    (c) =>
      (!source || source.characterIds.includes(c.id)) &&
      (query ? c.name.toLowerCase().includes(query) : c.team === team),
  );
  return (
    <Sheet tall label="Choose characters" onClose={close}>
      <div className="picker-bar">
        <div className="script-tabs">
          {sheetTeams.map((t) => (
            <button
              key={t}
              aria-pressed={!query && t === team}
              onClick={(e) => {
                change(t);
                find('');
                e.currentTarget.closest('.sheet')?.scrollTo(0, 0);
              }}
            >
              <RoleCount
                team={t}
                count={ids.filter((id) => findCharacter(id)?.team === t).length}
              />
            </button>
          ))}
        </div>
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
          <button className="primary" onClick={close}>
            Done
          </button>
        </div>
      </div>
      {choices.length ? (
        <CharacterGrid
          compact
          choices={choices.map((character) => ({
            character,
            selected: ids.includes(character.id),
          }))}
          onPick={(c) => toggle(c.id)}
        />
      ) : (
        <p>No characters match those filters.</p>
      )}
    </Sheet>
  );
}
