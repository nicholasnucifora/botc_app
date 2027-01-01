import type { ReactNode } from 'react';
import { scriptIcon, type Script } from '../../data/scripts';
import { Icon } from './LineIcon';
import { Art } from './GuideControls';
import { Sheet } from './ScriptSheet';
import { SessionScene } from './SessionScene';

export function HomeTitle({
  location,
  controls,
}: {
  location: string;
  controls?: { design: ReactNode; switchLocation: () => void };
}) {
  return (
    <div className="mast">
      <img
        className="timepiece"
        src={`${import.meta.env.BASE_URL}ruby.svg`}
        alt=""
        width={47}
        height={47}
      />
      <h1>The Grim Hour</h1>
      {controls ? (
        <div className="home-location">
          {controls.design}
          <button onClick={controls.switchLocation} aria-label={'Switch location · ' + location}>
            <Icon name="pin" size={16} />
            <span>{location}</span>
            <Icon name="down" size={15} />
          </button>
        </div>
      ) : (
        <span>
          <Icon name="pin" size={16} />
          {location}
        </span>
      )}
    </div>
  );
}

export type Guest = { id: string; name: string; face: ReactNode };

export function NextGame({
  coming,
  storyteller,
  edit,
  viewing = false,
  empty,
}: {
  coming: Guest[];
  storyteller: Guest | null;
  edit: () => void;
  viewing?: boolean;
  empty?: string;
}) {
  return (
    <section
      className="next-game"
      onPointerDown={({ currentTarget, pointerType }) => {
        // On touch screens :active can arrive only after the finger lifts.
        if (pointerType !== 'mouse') currentTarget.dataset.pressed = '';
      }}
      onPointerUp={({ currentTarget }) => delete currentTarget.dataset.pressed}
      onPointerCancel={({ currentTarget }) => delete currentTarget.dataset.pressed}
    >
      <span className="glow" aria-hidden="true" />
      <div className="row section-head">
        <h2 className="rule">Next game</h2>
      </div>
      <button
        className="attendance"
        onClick={edit}
        aria-label={
          'Edit attendance, ' + coming.length + (coming.length === 1 ? ' player' : ' players')
        }
      >
        <span className="host">
          {!viewing && storyteller?.face}
          <span>
            <small>{viewing ? 'Players' : 'Storyteller'}</small>
            <strong>
              {viewing ? 'Who’s coming?' : (storyteller?.name ?? 'Choose storyteller')}
            </strong>
          </span>
          <span>
            <Icon name="people" size={17} />
            {coming.length} {coming.length === 1 ? 'player' : 'players'}
            <Icon name="next" size={16} />
          </span>
        </span>
        {!coming.length && empty && <small className="empty-roster">{empty}</small>}
        {coming.length > 0 && (
          <span className="roster">
            {coming.map(({ id, name, face }) => (
              <span key={id}>
                {face}
                {name}
              </span>
            ))}
          </span>
        )}
      </button>
    </section>
  );
}

type Entry = {
  id: string;
  name: string;
  script?: Script | undefined;

  ready: (Guest & { total: number })[];
  prepare: () => void;
  details?: () => void;
  sizes: number[];
  disabled?: boolean;
};

// Only the public script and counts by maker can reach these rows. Bag contents
// stay behind the identity check on the prepared bags screen.
export function ScriptList({
  rows,
  start,
  read,
  count,
  busy,
  opened,
  inspect,
  abilities,
  expand,
  query,
  search,
  children,
}: {
  rows: Entry[];
  start: (script: Script, sizes: number[], hasBag: boolean) => void;
  read?: (scriptId: string, characterId: string) => void;
  count: number;
  busy: boolean;
  opened: string[];
  inspect: (id: string) => void;
  abilities: string[];
  expand: (id: string) => void;
  query: string | null;
  search: (s: string | null) => void;
  children?: ReactNode;
}) {
  return (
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
          {rows.map(
            ({ id, name, script, ready, prepare: chooseSize, details, sizes, disabled }) => {
              if (!script)
                return (
                  <li key={id} className="unavailable-row">
                    <button className="sheet-name" onClick={details}>
                      <strong>{name}</strong>
                      <small>Unplayable · Review sheet</small>
                      <Icon name="next" size={16} />
                    </button>
                  </li>
                );
              const icon = scriptIcon(script);
              const total = ready.reduce((sum, m) => sum + m.total, 0);
              const word = total === 1 ? 'bag' : 'bags';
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
                      {icon && <Art id={icon} />}
                      <strong>{script.name}</strong>
                    </span>
                    <Icon name="down" size={15} />
                  </button>
                  <div className="sheet-actions">
                    <button
                      disabled={disabled}
                      aria-haspopup={busy ? 'dialog' : undefined}
                      aria-label={'Host game · ' + script.name}
                      onClick={() => start(script, sizes, total > 0)}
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
                        count +
                        ' players · ' +
                        ready.map((r) => r.name + ' ' + r.total).join(', ')
                      }
                    >
                      <span>
                        <Icon name="bag" size={15} />
                        {count} players · {total} {word} ready
                      </span>
                      <span className="ready-makers">
                        {ready.map((r) => (
                          <span key={r.id}>
                            {r.face}
                            {r.name}
                            {r.total > 1 ? ' ×' + r.total : ''}
                          </span>
                        ))}
                      </span>
                    </button>
                  )}
                  {!busy && sizes.length > 0 && !sizes.includes(count) && (
                    <small>
                      Standard player counts ·{' '}
                      {sizes.length === sizes.at(-1)! - sizes[0]! + 1 && sizes.length > 2
                        ? sizes[0] + '–' + sizes.at(-1)
                        : sizes.join(', ')}
                    </small>
                  )}
                  {isOpen && (
                    <div className="inspect-sheet">
                      <Sheet
                        script={script}
                        sheetAction={
                          details && (
                            <button
                              className="print-sheet"
                              aria-label="Print & export"
                              onClick={details}
                            >
                              <Icon name="print" size={17} />
                              <span>Print &amp; export</span>
                            </button>
                          )
                        }
                        abilities={show}
                        change={() => expand(script.id)}
                        read={read && ((characterId) => read(script.id, characterId))}
                      />
                      <div className="inspect-links">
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
                    </div>
                  )}
                </li>
              );
            },
          )}
        </ul>
      ) : (
        <p className="subtle">No matching scripts.</p>
      )}

      {children}
    </section>
  );
}

export function HistoryRow({
  number,
  good,
  time,
  tokens,
  review,
  manage,
  redesigned,
}: {
  number: number;
  good: boolean;
  time: ReactNode;
  tokens: ReactNode;
  review: () => void;
  manage?: { move: () => void; remove: () => void };
  redesigned: boolean;
}) {
  const move = manage && (
    <button
      className={redesigned ? 'past-game-move' : 'quiet-link'}
      title={redesigned ? 'Move to another host' : undefined}
      aria-label={`Move game ${number} to another host`}
      onClick={manage.move}
    >
      {redesigned ? <Icon name="move" size={20} /> : 'Move'}
    </button>
  );
  return (
    <div className="past-game-row">
      <button className="list-button past-game" onClick={review}>
        <span className="row" style={{ width: '100%' }}>
          <span className="grow">
            <strong>Game {number}</strong>
            {time}
          </span>
          <span className={good ? 'good-text' : 'evil-text'}>
            {good ? 'Good' : 'Evil'} won {redesigned ? <Icon name="next" size={15} /> : '›'}
          </span>
        </span>
        {tokens}
      </button>
      {manage && (
        <div className="past-game-actions">
          {redesigned && move}
          <button
            className="danger-text past-game-delete"
            title={redesigned ? 'Delete game' : undefined}
            aria-label={`Delete game ${number}`}
            onClick={manage.remove}
          >
            {redesigned ? <Icon name="trash" /> : 'Delete'}
          </button>
          {!redesigned && move}
        </div>
      )}
    </div>
  );
}

export function SessionCard({
  session,
  count,
  canHost,
}: {
  session?: {
    name: string;
    phase: string;
    setup: boolean;
    resume: () => void;
    end: () => void;
    details?: string;
    note?: ReactNode;
  };
  count: number;
  canHost?: boolean;
}) {
  return (
    <section className="hero" data-art="Vigil" data-session={session ? 'playing' : 'next'}>
      <SessionScene next={!session} />
      {session ? (
        <>
          {session.details ? (
            <details className="game-details">
              <summary className="eyebrow">
                <i /> In progress <Icon name="down" size={14} />
              </summary>
              {session.details}
            </details>
          ) : (
            <div className="eyebrow">
              <i /> In progress
            </div>
          )}
          <h2>{session.name}</h2>
          <p>
            {session.phase}{' '}
            <span>
              <b>·</b> {count} {count === 1 ? 'player' : 'players'}
            </span>
          </p>
          {session.note}
          <div className="hero-actions">
            <button className="primary" onClick={session.resume}>
              Resume <span>{session.setup ? 'setup' : 'game'}</span> <Icon name="arrow" />
            </button>
            <button className="end-sample" onClick={session.end}>
              {session.setup ? 'Cancel setup' : 'End game'}
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="eyebrow">Next session</div>
          <h2>{count ? count + (count === 1 ? ' player' : ' players') : 'Who’s playing?'}</h2>
          <p className="idle-copy">
            {canHost ? (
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
}
