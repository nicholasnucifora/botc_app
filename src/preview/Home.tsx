import type { Script } from '../data/scripts';
import { catalog, guests, presets } from './sample';
import { Brand, Icon } from './Art';
import { Art, Face } from './People';
import { SessionScene } from './SessionScene';
import { Sheet } from './Sheet';
import { readyFor, type Saved } from './bagExamples';

export type Session = { script: Script; count: number; stage: 'day' | 'setup' };
export type HomeAction =
  | { kind: 'prepare' | 'busy' | 'host'; script: Script; sizes: number[] }
  | { kind: 'end' }
  | { kind: 'guests' };

export function Attendance({
  coming,
  toggle,
}: {
  coming: string[];
  toggle: (name: string) => void;
}) {
  return (
    <>
      <p className="subtle">
        {coming.length} {coming.length === 1 ? 'player' : 'players'} · Storyteller stays the same
      </p>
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
  opened,
  inspect,
  abilities,
  expand,
  saved,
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
  opened: string[];
  inspect: (id: string) => void;
  abilities: string[];
  expand: (id: string) => void;
  saved: Saved[];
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
  const nextGame = (
    <section
      key={layout}
      className="next-game"
      onPointerDown={({ currentTarget, pointerType }) => {
        // On touch screens :active can arrive only after the finger lifts.
        if (pointerType !== 'mouse') currentTarget.dataset.pressed = '';
      }}
      onPointerUp={({ currentTarget }) => delete currentTarget.dataset.pressed}
      onPointerCancel={({ currentTarget }) => delete currentTarget.dataset.pressed}
      onPointerMove={(event) => {
        if (
          event.pointerType !== 'mouse' ||
          window.matchMedia('(prefers-reduced-motion: reduce)').matches
        )
          return;
        const card = event.currentTarget;
        const x = event.clientX - card.getBoundingClientRect().left;
        card.style.setProperty('--shine', x + 'px');
      }}
      onPointerLeave={(event) => event.currentTarget.style.removeProperty('--shine')}
    >
      <span className="glow" aria-hidden="true" />
      <div className="row section-head">
        <h2 className="rule">Next game</h2>
      </div>
      <button
        className="attendance"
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
            {coming.length} {coming.length === 1 ? 'player' : 'players'}
            <Icon name="next" size={16} />
          </span>
        </span>
        {coming.length > 0 && (
          <span className="roster">
            {coming.map((name) => (
              <span key={name}>
                <Face name={name} />
                {name}
              </span>
            ))}
          </span>
        )}
      </button>
    </section>
  );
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
      {rows.length ? (
        <ul className="script-choices">
          {rows.map(({ script, icon, sizes }) => {
            const ready = readyFor(saved, script, coming.length);
            const total = ready.reduce((sum, m) => sum + m.total, 0);
            const word = total === 1 ? 'bag' : 'bags';
            const canSeat = sizes.includes(coming.length);
            const start = () =>
              session
                ? showPanel({ kind: 'busy', script, sizes })
                : canSeat
                  ? ready.length
                    ? showPanel({ kind: 'host', script, sizes })
                    : host(script)
                  : edit();
            const chooseSize = () => showPanel({ kind: 'prepare', script, sizes });
            const isOpen = opened.includes(script.id);
            const show = abilities.includes(script.id);
            return (
              <li key={script.id}>
                <button
                  className="sheet-name"
                  aria-expanded={isOpen}
                  onClick={() => inspect(script.id)}
                >
                  <span>
                    <Art id={icon} />
                    <strong>{script.name}</strong>
                  </span>
                  <Icon name="down" size={15} />
                </button>
                <div className="sheet-actions">
                  <button
                    aria-haspopup={session ? 'dialog' : undefined}
                    aria-label={'Host game · ' + script.name}
                    onClick={start}
                  >
                    <Icon name="play" size={18} />
                    Host
                  </button>
                  <button aria-label={'Prepare bag · ' + script.name} onClick={chooseSize}>
                    <Icon name="bag" size={20} />
                    Prepare
                  </button>
                </div>
                {ready.length > 0 && (
                  <button
                    className="ready-line"
                    onClick={chooseSize}
                    aria-label={
                      'Bags for ' +
                      script.name +
                      ' · ' +
                      coming.length +
                      ' players · ' +
                      ready.map((r) => r.name + ' ' + r.total).join(', ')
                    }
                  >
                    <span>
                      <Icon name="bag" size={15} />
                      {coming.length} players · {total} {word} ready
                    </span>
                    <span className="ready-makers">
                      {ready.map((r) => (
                        <span key={r.name}>
                          <Face name={r.name} />
                          {r.name}
                          {r.total > 1 ? ' ×' + r.total : ''}
                        </span>
                      ))}
                    </span>
                  </button>
                )}
                {!session && !canSeat && (
                  <small>Choose a supported guest count to host · {sizes.join(', ')}</small>
                )}
                {isOpen && (
                  <div className="inspect-sheet">
                    <Sheet script={script} abilities={show} change={() => expand(script.id)} />
                    <button
                      className="close-sheet"
                      onClick={(e) => {
                        const header = e.currentTarget.closest('li')?.querySelector('button');
                        inspect(script.id);
                        header?.focus({ preventScroll: true });
                        header?.scrollIntoView({ block: 'center' });
                      }}
                    >
                      Close sheet <Icon name="down" size={15} />
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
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
  const scene = presets.home[art]!;
  const hero = (
    <section className="hero" data-art={scene} data-session={session ? 'playing' : 'next'}>
      <SessionScene name={scene} next={!session} />
      {session ? (
        <>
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
              Resume <span>{session.stage === 'setup' ? 'setup' : 'game'}</span>{' '}
              <Icon name="arrow" />
            </button>
            <button className="end-sample" onClick={() => showPanel({ kind: 'end' })}>
              {session.stage === 'setup' ? 'Cancel setup' : 'End game'}
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="eyebrow">Next session</div>
          <h2>
            {coming.length
              ? coming.length + (coming.length === 1 ? ' player' : ' players')
              : 'Who’s playing?'}
          </h2>
          <p className="idle-copy">
            {catalog.some(({ sizes }) => sizes.includes(coming.length)) ? (
              <>
                Choose a script below and tap <strong>Host</strong>.
              </>
            ) : (
              <>
                Edit <strong>Next game</strong> to choose players before hosting.
              </>
            )}
          </p>
        </>
      )}
    </section>
  );
  return (
    <div className="home-layout" data-design={presets.home[layout]}>
      <div className="mast">
        <Brand layout={layout} />
        <h1>The Grim Hour</h1>
        <span>
          <Icon name="pin" size={16} />
          Ravenswood House
        </span>
      </div>
      <div className="columns spotlight">
        {hero}
        {nextGame}
      </div>
      {sheets}
    </div>
  );
}
