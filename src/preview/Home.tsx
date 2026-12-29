import { TROUBLE_BREWING, BAD_MOON_RISING, SECTS_AND_VIOLETS, type Script } from '../data/scripts';
import { mixedSheets } from '../engine/testing/mixedSheets';
import { sheetSizes } from '../engine/setup/sheets';
import { Clock, Icon } from './Art';
import { Art, Face } from './People';
import { guests } from './sample';

const catalog = [TROUBLE_BREWING, BAD_MOON_RISING, SECTS_AND_VIOLETS, ...mixedSheets].map(
  (script, i) => ({
    script,
    icon: ['imp', 'zombuul', 'vortox'][i] ?? script.characterIds[0]!,
    sizes: sheetSizes(script),
  }),
);

export type Session = { script: Script; count: number; stage: 'day' | 'setup' };
export type HomeAction =
  { kind: 'prepare'; script: Script; sizes: number[] } | { kind: 'end' } | { kind: 'guests' };

export function Attendance({
  coming,
  toggle,
}: {
  coming: string[];
  toggle: (name: string) => void;
}) {
  return (
    <>
      <p className="subtle">{coming.length} players · Storyteller stays the same</p>
      <div className="guest-grid">
        {guests.map((name) => (
          <button key={name} aria-pressed={coming.includes(name)} onClick={() => toggle(name)}>
            <Face name={name} />
            {name}
            {coming.includes(name) && <Icon name="check" size={16} />}
          </button>
        ))}
      </div>
    </>
  );
}

export function Home({
  preparing,
  prepare,
  host,
  resume,
  coming,
  showPanel,
  layout,
  art,
  query,
  search,
  session,
  added,
  add,
}: {
  preparing: boolean;
  prepare: (value: boolean) => void;
  host: (s: Script) => void;
  resume: () => void;
  coming: string[];
  showPanel: (action: HomeAction) => void;
  layout: number;
  art: number;
  query: string | null;
  search: (s: string | null) => void;
  session: Session | null;
  added: number;
  add: () => void;
}) {
  const visible = catalog.slice(0, 11 + added);
  const rows = visible.filter(({ script }) =>
    script.name.toLowerCase().includes(query?.trim().toLowerCase() ?? ''),
  );
  const edit = () => showPanel({ kind: 'guests' });
  const tonight = (
    <section className="tonight">
      <div className="row section-head">
        <h2 className="rule">Tonight</h2>
        <button className="edit" onClick={edit}>
          <Icon name="edit" size={15} />
          Edit guests
        </button>
      </div>
      <button
        className="card attendance"
        onClick={edit}
        aria-label={'Edit attendance, ' + coming.length + ' players'}
      >
        <span className="host">
          <Face name="Robin" />
          <span>
            <small>Storyteller</small>
            <strong>Robin</strong>
          </span>
          <span>
            <Icon name="people" size={17} />
            {coming.length} players
            <Icon name="next" size={16} />
          </span>
        </span>
        <span className="roster">
          {coming.map((name) => (
            <span key={name}>
              <Face name={name} />
              {name}
            </span>
          ))}
        </span>
      </button>
    </section>
  );
  const bagMode = !!session || preparing;
  const sheets = (
    <section className="home-sheets">
      <div className="row section-head">
        <h2 className="rule">Scripts</h2>
        <button
          className="open-search"
          aria-expanded={query !== null}
          aria-label={query === null ? 'Search scripts' : 'Close search'}
          onClick={({ currentTarget }) => {
            if (query !== null) {
              search(null);
              return;
            }
            const area = currentTarget.closest('section');
            search('');
            requestAnimationFrame(() => area?.querySelector('input')?.focus());
          }}
        >
          {query === null ? <Icon name="search" /> : 'Close'}
        </button>
      </div>
      {query !== null && (
        <label className="find">
          <Icon name="search" size={17} />
          <input
            type="search"
            aria-label="Find a script"
            placeholder="Find a script"
            value={query}
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') search(null);
            }}
          />
        </label>
      )}
      {session ? (
        <p className="host-hint">
          End the current game to host another. You can still prepare bags.
        </p>
      ) : (
        <p className="host-hint">Host with tonight’s guests or prepare a bag for later.</p>
      )}
      {rows.length ? (
        <>
          {layout === 2 && (
            <div className="mode-pick">
              <button disabled={!!session} aria-pressed={!bagMode} onClick={() => prepare(false)}>
                <Icon name="play" size={15} /> Host game
              </button>
              <button aria-pressed={bagMode} onClick={() => prepare(true)}>
                <Icon name="bag" size={17} /> Prepare bag
              </button>
            </div>
          )}
          {layout === 3 && (
            <div className="action-key" aria-hidden="true">
              <span>Host</span>
              <span>Prepare</span>
            </div>
          )}
          <ul className="script-choices">
            {rows.map(({ script, icon, sizes }) => {
              const canSeat = sizes.includes(coming.length);
              const start = () => (canSeat ? host(script) : edit());
              const chooseSize = () => showPanel({ kind: 'prepare', script, sizes });
              const title = (
                <>
                  <Art id={icon} />
                  <strong>{script.name}</strong>
                </>
              );
              return (
                <li key={script.id}>
                  {layout === 2 ? (
                    <button
                      className="sheet-name"
                      aria-label={(bagMode ? 'Prepare bag · ' : 'Host game · ') + script.name}
                      onClick={bagMode ? chooseSize : start}
                    >
                      {title}
                      <Icon name={bagMode ? 'bag' : 'play'} size={18} />
                    </button>
                  ) : (
                    <>
                      <div className="sheet-name">{title}</div>
                      <div className="sheet-actions">
                        <button
                          disabled={!!session}
                          aria-label={'Host game · ' + script.name}
                          onClick={start}
                        >
                          <Icon name="play" size={15} />
                          {layout !== 3 && 'Host'}
                        </button>
                        <button aria-label={'Prepare bag · ' + script.name} onClick={chooseSize}>
                          <Icon name="bag" size={17} />
                          {layout !== 3 && 'Prepare'}
                        </button>
                      </div>
                    </>
                  )}
                  {!session && !canSeat && (layout !== 2 || !bagMode) && (
                    <small>Choose a supported guest count to host · {sizes.join(', ')}</small>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <p className="subtle">No matching scripts.</p>
      )}
      {query === null && catalog[visible.length] && (
        <button
          className="add-sample"
          onClick={({ currentTarget }) => {
            const area = currentTarget.closest('section');
            add();
            requestAnimationFrame(() =>
              area?.querySelector('li:last-child')?.scrollIntoView({ block: 'nearest' }),
            );
          }}
        >
          + Add sample sheet
        </button>
      )}
    </section>
  );
  const hero = session && (
    <section className={'hero art-' + art}>
      <div className="eyebrow">
        <i /> In progress
      </div>
      <h2>{session.script.name}</h2>
      <p>
        {session.stage === 'day' ? 'Day 2 · Discussion' : 'Game setup'}{' '}
        <span>
          <b>·</b> {session.count} players
        </span>
      </p>
      <div className="hero-actions">
        <button className="primary" onClick={resume}>
          Resume {session.stage === 'setup' ? 'setup' : 'game'} <Icon name="arrow" />
        </button>
        <button className="end-sample" onClick={() => showPanel({ kind: 'end' })}>
          {session.stage === 'setup' ? 'Cancel setup' : 'End game'}
        </button>
      </div>
      {art === 3 && (
        <div className="seal">
          <Clock />
        </div>
      )}
    </section>
  );
  return (
    <div className={'home-layout home-' + layout + (session ? '' : ' ready')}>
      <div className="mast">
        <Clock />
        <h1>Storyteller</h1>
        <span>
          <Icon name="pin" size={16} />
          Ravenswood House
        </span>
      </div>
      {layout === 0 ? (
        <>
          {hero}
          {tonight}
          {sheets}
        </>
      ) : layout !== 3 ? (
        <>
          <div className="columns spotlight">
            {hero}
            {tonight}
          </div>
          {sheets}
        </>
      ) : (
        <div className="columns ledger">
          <div>
            {hero}
            {tonight}
          </div>
          {sheets}
        </div>
      )}
    </div>
  );
}
