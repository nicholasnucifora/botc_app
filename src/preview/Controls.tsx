import { useEffect, useRef, useState, type ReactNode } from 'react';
import { clocks, type Clock, type HomeDesign } from './homeDesign';
import { Brand, Icon } from './Art';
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

function ClockPicker({
  selected,
  choose,
  light,
  phone,
}: {
  selected: Clock;
  choose: (clock: Clock) => void;
  light: boolean;
  phone: number;
}) {
  const [open, setOpen] = useState(false);
  const step = (delta: number) =>
    choose(clocks[(clocks.indexOf(selected) + delta + clocks.length) % clocks.length]!);
  return (
    <>
      <div className="home-picker" role="group" aria-label="Clock">
        <span>Clock</span>
        <button aria-label="Previous clock" onClick={() => step(-1)}>
          <Icon name="next" size={17} />
        </button>
        <select
          aria-label="Clock face"
          value={selected}
          onChange={(e) => choose(clocks[e.target.selectedIndex]!)}
        >
          {clocks.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <button aria-label="Next clock" onClick={() => step(1)}>
          <Icon name="next" size={17} />
        </button>
        <button className="all-clocks" aria-haspopup="dialog" onClick={() => setOpen(true)}>
          All clocks
        </button>
      </div>
      {open && (
        <Panel title="Clock faces" light={light} width={phone} done={() => setOpen(false)}>
          <div className="dial-gallery">
            {clocks.map((name) => (
              <button
                key={name}
                aria-pressed={selected === name}
                onClick={() => {
                  choose(name);
                  setOpen(false);
                }}
              >
                <Brand dial={name} />
                {name}
              </button>
            ))}
          </div>
        </Panel>
      )}
    </>
  );
}

export function Toolbar({
  page,
  navigate,
  design,
  setDesign,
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
  examples = defaults,
  choose,
}: {
  page: Page;
  navigate: (p: Page) => void;
  design: HomeDesign;
  setDesign: (design: HomeDesign) => void;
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
  examples?: Situations;
  choose?: (example: Situations[keyof Situations]) => void;
}) {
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
        {page === 'home' && (
          <>
            <ClockPicker
              selected={design.clock}
              choose={(clock) => setDesign({ clock })}
              light={light && !both}
              phone={phone}
            />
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
