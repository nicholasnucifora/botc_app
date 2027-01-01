import { useEffect, useRef, useState, type ReactNode } from 'react';
import { playerExamples, sceneIds, readPlayerScene, type PlayerScene } from './playerExamples';
import { Icon } from './Art';
import { published, watchReleases } from '../app/releases';
import {
  maybe,
  finished,
  defaults,
  situations,
  type Situations,
  inReview,
  sizes,
  type Page,
} from './sample';

export function Panel({
  title,
  closeLabel = 'Done',
  children,
  done,
  width,
  light,
}: {
  title: string;
  closeLabel?: string;
  children: ReactNode;
  done: () => void;
  width: number;
  light: boolean;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = modal.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      ref={modal}
      className="inspector"

      data-tone={light ? 'light' : 'dark'}
      style={{ width: width ? width - 16 : 460 }}
      aria-label={title}
      onCancel={done}
      onClick={(e) => {
        if (e.target === e.currentTarget) done();
      }}
    >
      <div>
        <div className="row">
          <h2>{title}</h2>
          <button className="primary" onClick={done}>
            {closeLabel}
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

// Refresh this tab only. Activating a waiting worker here could interrupt a live game.
function PreviewVersion() {
  const [status, setStatus] = useState('');
  const button = useRef<HTMLButtonElement>(null);
  const lastCheck = useRef(0);
  async function check(action: 'auto' | 'manual' | 'apply' = 'auto') {
    // A tap takes priority over a slower check triggered by regaining focus.
    const request = ++lastCheck.current;
    try {
      const build = import.meta.env.PROD ? await published() : __BUILD_ID__;
      if (request !== lastCheck.current) return;
      if (build === __BUILD_ID__) {
        setStatus(action !== 'auto' ? 'Current' : '');
      } else if (
        action === 'apply' &&
        button.current?.isConnected &&
        !document.hidden &&
        !document.querySelector('dialog[open]')
      ) {
        location.replace(
          location.pathname + '?release=' + encodeURIComponent(build) + location.hash,
        );
      } else setStatus('Update');
    } catch {
      if (request === lastCheck.current && action !== 'auto') setStatus('Retry');
    }
  }
  useEffect(() => watchReleases(() => void check()), []);
  const ready = status === 'Update';
  return (
    <button
      ref={button}
      className={ready ? 'version ready' : 'version'}
      onClick={() => void check(ready ? 'apply' : 'manual')}
      aria-label={
        (ready ? 'Update preview' : 'Check preview for updates') +
        ' · ' +
        __BUILD_ID__ +
        (ready ? '' : ' ' + status)
      }
      aria-live="polite"
    >
      <Icon name="refresh" size={15} />
      <span>Preview</span>
      {status || __BUILD_ID__}
    </button>
  );
}

export function Toolbar({
  page,
  navigate,
  desktop,
  phone,
  device,
  both,
  light,
  setTone,
  betweenGames,
  previewSession,
  poisoned,
  poison,
  deadMonk,
  skip,
  tokens,
  mark,
  player,
  examples = defaults,
  choose,
}: {
  page: Page;
  navigate: (p: Page) => void;
  desktop: boolean;
  phone: number;
  device: (n: number) => void;
  both: boolean;
  light: boolean;
  setTone: (s: string) => void;
  betweenGames: boolean;
  previewSession: (next: boolean) => void;
  poisoned: boolean;
  poison: () => void;
  deadMonk: boolean;
  skip: () => void;
  tokens: boolean | null;
  mark: () => void;
  player?: {
    scene: PlayerScene;
    select: (scene: PlayerScene) => void;
    look: 'new' | 'old' | 'both';
    change: (look: 'new' | 'old' | 'both') => void;
    reset: () => void;
  };
  examples?: Situations;
  choose?: (example: Situations[keyof Situations]) => void;
}) {
  const move = (step: number) => {
    if (player)
      player.select(
        sceneIds[(sceneIds.indexOf(player.scene) + step + sceneIds.length) % sceneIds.length]!,
      );
  };
  const group = (name: string, items: Page[]) =>
    !items.length ? null : (
      <div className="page-group" role="group" aria-label={name}>
        <span>{name}</span>
        {items.map((p) => (
          <button
            key={p}
            aria-label={p === 'players' ? 'Player screens' : undefined}
            aria-pressed={page === p}
            onClick={() => navigate(p)}
          >
            <Icon
              name={
                p === 'players'
                  ? 'people'
                  : p === 'popups'
                    ? 'sheets'
                    : p === 'install'
                      ? 'phone'
                      : p
              }
              size={17}
            />
            {p === 'players' ? 'Players' : p === 'popups' ? 'Pop-ups' : p}
          </button>
        ))}
      </div>
    );
  return (
    <header className="bar">
      <div className="bar-inner">
        <PreviewVersion />
        <nav aria-label="Preview screens">
          {group('Finished', finished)}
          {group('Maybe', maybe)}
          {group('In review', inReview)}
        </nav>
        {desktop && (
          <div className="options devices" role="group" aria-label="Screen size">
            <button aria-pressed={!phone} onClick={() => device(0)}>
              <Icon name="desktop" size={17} />
              Desktop
            </button>
            <button aria-pressed={!!phone} onClick={() => device(phone || 390)}>
              <Icon name="phone" size={17} />
              Mobile
            </button>
            {phone > 0 && (
              <select
                aria-label="Mobile width"
                value={phone}
                onChange={(e) => device(Number(e.target.value))}
              >
                {sizes.map((n) => (
                  <option key={n} value={n}>
                    {n} px
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
        {page === 'players' && player ? (
          <div className="options tones" role="group" aria-label="Player screen design">
            <button aria-pressed={player.look === 'old'} onClick={() => player.change('old')}>
              Old
            </button>
            <button aria-pressed={player.look === 'new'} onClick={() => player.change('new')}>
              New
            </button>
            {desktop && (
              <button aria-pressed={both} onClick={() => player.change(both ? 'new' : 'both')}>
                <Icon name="split" size={17} /> Compare
              </button>
            )}
          </div>
        ) : (
          <div className="options tones" role="group" aria-label="Appearance">
            <button aria-pressed={!light && !both} onClick={() => setTone('dark')}>
              <Icon name="night" size={17} />
              Dark
            </button>
            <button aria-pressed={light && !both} onClick={() => setTone('light')}>
              <Icon name="day" size={17} />
              Light
            </button>
            {desktop && (
              <button
                aria-pressed={both}
                onClick={() => setTone(both ? (light ? 'light' : 'dark') : 'compare')}
              >
                <Icon name="split" size={17} />
                Compare
              </button>
            )}
          </div>
        )}
      </div>

      <div className={'tuning tuning-' + page}>
        {page === 'players' && player && (
          <div className="scene-bar">
            <button aria-label="Previous player screen" onClick={() => move(-1)}>
              <Icon name="next" size={18} />
            </button>
            <select
              aria-label="Player screen example"
              value={player.scene}
              onChange={(e) => player.select(readPlayerScene(e.target.value))}
            >
              {[...new Set(sceneIds.map((id) => playerExamples[id].group))].map((group) => (
                <optgroup key={group} label={group}>
                  {sceneIds
                    .filter((id) => playerExamples[id].group === group)
                    .map((id) => (
                      <option key={id} value={id}>
                        {playerExamples[id].label}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
            <button aria-label="Next player screen" onClick={() => move(1)}>
              <Icon name="next" size={18} />
            </button>
            <button aria-label="Reset example" onClick={player.reset}>
              <Icon name="refresh" size={16} />
              <span>Reset</span>
            </button>
          </div>
        )}
        {page !== 'players' && page !== 'home' && page !== 'info' && page !== 'popups' && (
          <label className="situation">
            <span>{page === 'install' ? 'Device' : 'Situation'}</span>
            <select
              aria-label="Preview situation"
              value={examples[page]}
              onChange={(e) => choose?.(e.target.value as Situations[keyof Situations])}
            >
              {Object.entries(situations[page]).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        )}
        {page === 'home' && (
          <div className="session-view" role="group" aria-label="Preview game state">
            <button aria-pressed={!betweenGames} onClick={() => previewSession(false)}>
              In progress
            </button>
            <button aria-pressed={betweenGames} onClick={() => previewSession(true)}>
              Next session
            </button>
          </div>
        )}
        {page === 'day' && tokens !== null && (
          <button aria-pressed={tokens} className="example" onClick={mark}>
            Reminders {tokens ? 'on' : 'off'}
          </button>
        )}
        {page === 'night' && (
          <div className="scenarios">
            <button aria-pressed={deadMonk} className="example" onClick={skip}>
              Monk dead
            </button>
            <button aria-pressed={poisoned} className="example" onClick={poison}>
              Poisoned
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
