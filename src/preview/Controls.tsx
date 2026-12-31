import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from './Art';
import { published, watchReleases } from '../app/releases';
import {
  maybe,
  finished,
  defaults,
  situations,
  type Situations,
  letters,
  inReview,
  presets,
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
  layout,
  change,
  desktop,
  phone,
  device,
  both,
  light,
  setTone,
  art,
  paint,
  betweenGames,
  previewSession,
  poisoned,
  poison,
  deadMonk,
  skip,
  tokens,
  mark,
  examples = defaults,
  choose,
}: {
  page: Page;
  navigate: (p: Page) => void;
  layout: number;
  change: (n: number) => void;
  desktop: boolean;
  phone: number;
  device: (n: number) => void;
  both: boolean;
  light: boolean;
  setTone: (s: string) => void;
  art: number;
  paint: (i: number) => void;
  betweenGames: boolean;
  previewSession: (next: boolean) => void;
  poisoned: boolean;
  poison: () => void;
  deadMonk: boolean;
  skip: () => void;
  tokens: boolean | null;
  mark: () => void;
  examples?: Situations;
  choose?: (example: Situations[keyof Situations]) => void;
}) {
  const options = presets[page];
  const canCompare = options.length > 1;
  const group = (name: string, items: Page[]) =>
    !items.length ? null : (
      <div className="page-group" role="group" aria-label={name}>
        <span>{name}</span>
        {items.map((p) => (
          <button key={p} aria-pressed={page === p} onClick={() => navigate(p)}>
            <Icon name={p === 'popups' ? 'sheets' : p} size={17} />
            {p === 'popups' ? 'Pop-ups' : p}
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
      </div>

      <div className={'tuning tuning-' + page}>
        {page !== 'home' && page !== 'info' && page !== 'popups' && (
          <label className="situation">
            <span>Situation</span>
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
        {canCompare && (
          <>
            <div className="layouts" role="group" aria-label="Layout preset">
              <span>Preset</span>
              {options.map((name, i) => (
                <button
                  key={name}
                  aria-pressed={layout === i}
                  onClick={() => change(i)}
                  title={page === 'home' ? name : undefined}
                  aria-label={page === 'home' ? letters[i] + ' · ' + name : undefined}
                >
                  <b>{letters[i]}</b>
                  <span>{name}</span>
                </button>
              ))}
            </div>
            {page !== 'home' && (
              <select
                className="pick-layout"
                aria-label="Layout preset"
                value={layout}
                onChange={(e) => change(Number(e.target.value))}
              >
                {options.map((name, i) => (
                  <option key={name} value={i}>
                    {letters[i]} · {name}
                  </option>
                ))}
              </select>
            )}
          </>
        )}
        {page === 'home' && (
          <>
            <label className="paint">
              <span>Art</span>
              <select
                aria-label="Home artwork"
                value={art}
                onChange={(e) => paint(Number(e.target.value))}
              >
                <option value="-1">Auto · {options[layout]}</option>
                {options.map((name, i) => (
                  <option key={name} value={i}>
                    Keep · {name}
                  </option>
                ))}
              </select>
            </label>
            <div className="session-view" role="group" aria-label="Preview game state">
              <button aria-pressed={!betweenGames} onClick={() => previewSession(false)}>
                In progress
              </button>
              <button aria-pressed={betweenGames} onClick={() => previewSession(true)}>
                Next session
              </button>
            </div>
          </>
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
