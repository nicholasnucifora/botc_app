import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from './Art';
import { artStyles, defaultArt, letters, pages, presets, sizes, type Page } from './sample';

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
  poisoned,
  poison,
  deadMonk,
  skip,
  tokens,
  mark,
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
  poisoned: boolean;
  poison: () => void;
  deadMonk: boolean;
  skip: () => void;
  tokens: boolean | null;
  mark: () => void;
}) {
  return (
    <header className="bar">
      <div className="bar-inner">
        <div className="brand">
          <span className="star" aria-hidden="true">
            ✦
          </span>
          Design preview
        </div>
        <nav aria-label="Preview screens">
          {pages.map((p) => (
            <button key={p} aria-pressed={page === p} onClick={() => navigate(p)}>
              <Icon name={p} size={17} />
              {p}
            </button>
          ))}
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
      <div className="tuning">
        <div className="layouts" role="group" aria-label="Layout preset">
          <span>Preset</span>
          {presets[page].map((name, i) => (
            <button key={name} aria-pressed={layout === i} onClick={() => change(i)}>
              <b>{letters[i]}</b>
              {name}
            </button>
          ))}
        </div>
        <select
          className="pick-layout"
          aria-label="Layout preset"
          value={layout}
          onChange={(e) => change(Number(e.target.value))}
        >
          {presets[page].map((name, i) => (
            <option key={name} value={i}>
              {letters[i]} · {name}
            </option>
          ))}
        </select>
        {page === 'home' && (
          <label className="paint">
            Art
            <select
              aria-label="Home artwork"
              value={art}
              onChange={(e) => paint(Number(e.target.value))}
            >
              <option value="-1">Auto · {artStyles[defaultArt[layout]!]}</option>
              {artStyles.map((name, i) => (
                <option key={name} value={i}>
                  {name}
                </option>
              ))}
            </select>
          </label>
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
