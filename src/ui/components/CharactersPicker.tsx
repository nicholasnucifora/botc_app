import { useRef, useState, type ReactNode } from 'react';
import type { CharacterDef } from '../../data/schema';
import type { StorytellerGroup } from '../../engine/setup/storytellerChoices';
import { CharacterToken } from './CharacterToken';
import './charactersPicker.css';

/** Keep the four mid-game options and existing picks handy across purpose changes. */
export function CharactersPicker({
  title,
  hint,
  hasJinxes,
  groups,
  live,
  chosen,
  chosenNote,
  canAdd,
  locked,
  onToggle,
  onClose,
}: {
  title: string;
  hint: ReactNode;
  hasJinxes: boolean;
  groups: readonly StorytellerGroup[];
  live: boolean;
  chosen: readonly string[];
  chosenNote: string;
  canAdd?: (id: string) => boolean;
  locked?: (id: string) => string | null;
  onToggle: (character: CharacterDef) => void;
  onClose: () => void;
}) {
  const [show, setShow] = useState(false);
  const [scope, setScope] = useState(live ? 'live' : 'all');
  const body = useRef<HTMLDivElement>(null);
  const chooseScope = (value: string) => {
    setScope(value);
    body.current?.scrollTo(0, 0);
  };
  const visible = groups.filter(
    (g) =>
      scope === 'all' ||
      (scope === 'live' && g.duringPlay) ||
      (scope === 'setup' && !g.duringPlay) ||
      scope === g.title,
  );
  if (scope === 'live') {
    const others = groups
      .filter((g) => !g.duringPlay)
      .flatMap((g) => g.items.filter((item) => chosen.includes(item.character.id)));
    if (others.length) visible.push({ title: 'Also in play', duringPlay: false, items: others });
  }
  const jinxes = <div className="extra-jinx">{hint}</div>;
  return (
    <div className="overlay extra-picker" role="dialog" aria-modal="true" aria-label={title}>
      <div className="extra-header">
        <div className="row">
          <strong className="grow">{title}</strong>
          {chosen.length > 0 && (
            <small className="muted">
              {chosen.length} {chosenNote.toLowerCase()}
            </small>
          )}
          <button className="primary" onClick={onClose}>
            Done
          </button>
        </div>
        <div className="row">
          <select
            aria-label="Browse by purpose"
            value={scope}
            onChange={(e) => chooseScope(e.target.value)}
          >
            {live ? (
              <>
                <option value="live">During play</option>
                <option value="setup">Setup choices</option>
              </>
            ) : (
              <option value="all">All purposes</option>
            )}
            <optgroup label="By purpose">
              {groups.map((g) => (
                <option key={g.title} value={g.title}>
                  {g.title}
                </option>
              ))}
            </optgroup>
          </select>
          <button className="chip" aria-pressed={show} onClick={() => setShow(!show)}>
            {show ? 'Hide abilities' : 'Show abilities'}
          </button>
        </div>
      </div>
      <div className="overlay-body extra-characters" ref={body}>
        {hasJinxes && jinxes}
        {live && visible[0]?.duringPlay === false && (
          <small className="muted">
            These are usually announced before play. Adding one now won’t change the deal or redo
            earlier steps.
          </small>
        )}
        {visible.map((group) => (
          <section key={group.title}>
            {scope !== group.title && <h3 className="section-title">{group.title}</h3>}
            <div className="extra-grid">
              {group.items.map(({ character, hint: why }) => {
                const selected = chosen.includes(character.id);
                const reason = selected && locked?.(character.id);
                const disabled =
                  !!reason || (!selected && canAdd !== undefined && !canAdd(character.id));
                return (
                  <button
                    type="button"
                    key={character.id}
                    className="extra-token"
                    aria-pressed={selected}
                    disabled={disabled}
                    onClick={() => onToggle(character)}
                  >
                    <span aria-hidden="true">
                      <CharacterToken character={character} size={42} tight />
                    </span>
                    <span className="extra-text">
                      <span className="extra-title">
                        <strong>{character.name}</strong>
                        {selected ? (
                          <span className="extra-picked">✓ {chosenNote}</span>
                        ) : disabled ? (
                          <small>Setup only</small>
                        ) : (
                          character.team === 'loric' && <small>Loric</small>
                        )}
                      </span>
                      <span className="extra-hint">{reason || why}</span>
                      {show && <span className="extra-ability">{character.ability}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
        {scope === 'live' && (
          <button className="link-button" onClick={() => chooseScope('setup')}>
            Browse setup choices
          </button>
        )}
        {live && scope !== 'live' && (
          <button className="link-button" onClick={() => chooseScope('live')}>
            Show mid-game choices
          </button>
        )}
        {!hasJinxes && jinxes}
      </div>
    </div>
  );
}

/** The ones chosen, small, with a button to change them (in a pop-up). */
export function ChosenCharacters({
  title,
  hint,
  chosen,
  onEdit,
  children,
}: {
  title: string;
  children?: ReactNode;
  /** What they are, while there aren't any. */
  hint: string;
  chosen: readonly CharacterDef[];
  onEdit: () => void;
}) {
  return (
    <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="row">
        <strong className="grow">{title}</strong>
        <button onClick={onEdit} aria-label={`${chosen.length ? 'Change' : 'Add'} ${title}`}>
          {chosen.length ? 'Change' : 'Add'}
        </button>
      </div>
      {chosen.length === 0 ? (
        <span className="muted" style={{ fontSize: '0.9rem' }}>
          {hint}
        </span>
      ) : (
        <div className="row" style={{ flexWrap: 'wrap', gap: 12 }}>
          {chosen.map((c) => (
            <span key={c.id} className="row" style={{ gap: 6 }}>
              <CharacterToken character={c} size={32} />
              {c.name}
            </span>
          ))}
        </div>
      )}
      {children}
    </section>
  );
}
