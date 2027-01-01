import { Sheet } from './Sheet';
import { Art } from './GuideControls';
import { BagOptionPanel } from './BagOptionPanel';
import { useRedesign } from '../redesign';
import { Icon } from './LineIcon';
import { useRef, useState, type ReactNode } from 'react';
import type { CharacterDef } from '../../data/schema';
import type { StorytellerGroup } from '../../engine/setup/storytellerChoices';
import { CharacterToken } from './CharacterToken';
import './charactersPicker.css';

/** During play the short list fits together. Only a bag needs the purpose filter. */
export function CharactersPicker({
  title,
  hint,
  hasJinxes,
  groups,
  inPlay,
  children,
  chosen,
  chosenNote,
  locked,
  onToggle,
  onClose,
  onCancel,
}: {
  title: string;
  hint: ReactNode;
  hasJinxes: boolean;
  groups: readonly StorytellerGroup[];
  inPlay?: readonly string[];
  children?: ReactNode;
  chosen: readonly string[];
  chosenNote: string;
  locked?: (id: string) => string | null;
  onToggle: (character: CharacterDef) => void;
  onClose: () => void;
  onCancel?: (() => void) | undefined;
}) {
  const modern = useRedesign();
  const [type, filter] = useState('all');
  const [show, setShow] = useState(false);
  const [scope, setScope] = useState('all');
  const body = useRef<HTMLDivElement>(null);
  const visible = groups.filter((g) => scope === 'all' || g.title === scope);
  const jinxes = <div className="extra-jinx">{hint}</div>;
  const count = inPlay?.length ?? chosen.length;
  const changes =
    inPlay &&
    (inPlay.some((id) => !chosen.includes(id)) || chosen.some((id) => !inPlay.includes(id)));
  if (modern && inPlay) {
    const available = groups.flatMap((g) => g.items);
    const adding = available.filter((row) => !inPlay.includes(row.character.id));
    const active = available.filter((row) => inPlay.includes(row.character.id));
    const tokens = (items: typeof available) => (
      <div className="popup-tokens">
        {items.map(({ character: c, hint }) => {
          const changed = chosen.includes(c.id) !== inPlay.includes(c.id);
          const reason = locked?.(c.id);
          return (
            <button
              key={c.id}
              aria-pressed={changed}
              disabled={!!reason}
              onClick={() => onToggle(c)}
            >
              <Art id={c.id} />
              {c.name}
              {changed && <small>{chosen.includes(c.id) ? 'Adding' : 'Removing'}</small>}
              {reason && <small>{reason}</small>}
              {show && (
                <small>
                  {hint} {c.ability}
                </small>
              )}
            </button>
          );
        })}
      </div>
    );
    return (
      <Sheet title={title} label={title} onClose={onCancel ?? onClose}>
        <button className="toggle-abilities" aria-pressed={show} onClick={() => setShow(!show)}>
          {show ? 'Hide' : 'Show'} abilities
        </button>
        {adding.length > 0 && (
          <>
            <strong>Add a Fabled</strong>
            {tokens(adding)}
          </>
        )}
        {active.length > 0 && (
          <>
            <strong>In play</strong>
            {tokens(active)}
          </>
        )}
        {children}
        <button className="primary" onClick={onClose}>
          {changes ? 'Read aloud' : 'Done'}
        </button>
      </Sheet>
    );
  }
  if (modern && !inPlay) {
    const options = visible
      .flatMap((g) => g.items)
      .filter(({ character: c }) => type === 'all' || c.team === type);
    return (
      <BagOptionPanel
        title={title}
        close={onClose}
        pick={(id) => {
          const row = options.find(({ character: c }) => c.id === id);
          if (row) onToggle(row.character);
        }}
        choices={options.map(({ character, hint }) => {
          const selected = chosen.includes(character.id),
            reason = selected && locked?.(character.id);
          return { character, selected, disabled: !!reason, note: reason || hint };
        })}
        filters={
          <div className="option-filters">
            <div role="group" aria-label="Character type">
              {['All', 'Fabled', 'Loric'].map((t) => (
                <button
                  key={t}
                  aria-pressed={type === t.toLowerCase()}
                  onClick={() => filter(t.toLowerCase())}
                >
                  {t}
                </button>
              ))}
            </div>
            <select
              aria-label="Browse by purpose"
              value={scope}
              onChange={(e) => setScope(e.target.value)}
            >
              <option value="all">Purpose</option>
              {groups.map((g) => (
                <option key={g.title}>{g.title}</option>
              ))}
            </select>
          </div>
        }
      >
        {children}
        {jinxes}
      </BagOptionPanel>
    );
  }
  return (
    <div className="overlay extra-picker" role="dialog" aria-modal="true" aria-label={title}>
      <div className="extra-header">
        <div className="row">
          <strong className="grow">{title}</strong>
          {count > 0 && !changes && (
            <small className="muted">
              {count} {chosenNote.toLowerCase()}
            </small>
          )}
          <button className="primary" onClick={onClose}>
            {changes ? 'Read aloud' : 'Done'}
          </button>
        </div>
        <div className="row">
          {inPlay ? (
            <span className="muted grow">During play</span>
          ) : (
            <select
              aria-label="Browse by purpose"
              value={scope}
              onChange={(e) => {
                setScope(e.target.value);
                body.current?.scrollTo(0, 0);
              }}
            >
              <option value="all">All purposes</option>
              <optgroup label="By purpose">
                {groups.map((g) => (
                  <option key={g.title} value={g.title}>
                    {g.title}
                  </option>
                ))}
              </optgroup>
            </select>
          )}
          <button className="chip" aria-pressed={show} onClick={() => setShow(!show)}>
            {show ? 'Hide abilities' : 'Show abilities'}
          </button>
        </div>
      </div>
      <div className="overlay-body extra-characters" ref={body}>
        {hasJinxes && !inPlay && jinxes}
        {visible.map((group) => (
          <section key={group.title}>
            {scope !== group.title && <h3 className="section-title">{group.title}</h3>}
            <div className="extra-grid">
              {group.items.map(({ character, hint: why }) => {
                const selected = chosen.includes(character.id);
                const reason = selected && locked?.(character.id);
                const active = inPlay?.includes(character.id);
                return (
                  <button
                    type="button"
                    key={character.id}
                    className="extra-token"
                    aria-pressed={selected}
                    disabled={!!reason}
                    onClick={() => onToggle(character)}
                  >
                    <span aria-hidden="true">
                      <CharacterToken character={character} size={42} tight />
                    </span>
                    <span className="extra-text">
                      <span className="extra-title">
                        <strong>{character.name}</strong>
                        {selected ? (
                          <span className="extra-picked">
                            ✓ {inPlay && !active ? 'Adding' : chosenNote}
                          </span>
                        ) : active ? (
                          <small>Removing</small>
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
        {children}
        {inPlay ? hasJinxes && jinxes : !hasJinxes && jinxes}
      </div>
    </div>
  );
}

/** The ones chosen, small, with a button to change them (in a pop-up). */
export function ChosenCharacters({
  picker,
  title,
  hint,
  chosen,
  onEdit,
  children,
}: {
  title: string;
  children?: ReactNode;
  picker?: ReactNode;
  /** What they are, while there aren't any. */
  hint: string;
  chosen: readonly CharacterDef[];
  onEdit: () => void;
}) {
  const modern = useRedesign();
  if (modern)
    return (
      <div className="bag-extra">
        {picker || (
          <button
            className="bag-option"
            onClick={onEdit}
            aria-label={(chosen.length ? 'Change ' : 'Add ') + title}
            aria-expanded={false}
          >
            <strong>{title}</strong>
            {chosen.slice(0, 3).map((c) => (
              <CharacterToken key={c.id} character={c} size={24} />
            ))}
            {chosen.length ? chosen.length + ' selected' : '+ Add'}
            <Icon name="down" size={16} />
          </button>
        )}
        {children}
      </div>
    );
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
      {picker}
    </section>
  );
}
