import { Icon } from './LineIcon';
import { useState, type ReactNode } from 'react';
import { getCharacter } from '../../data/characters';
import type { Script } from '../../data/scripts';
import { CharacterToken } from './CharacterToken';
import { Sheet } from './Sheet';

export function RandomBag({ random, disabled }: { random: () => void; disabled?: boolean }) {
  return (
    <button
      className="primary bag-random"
      disabled={disabled}
      onClick={random}
      aria-label="Random legal bag"
      title="Fill the remaining spaces, keeping your picks"
    >
      <Icon name="shuffle" />
      Random
    </button>
  );
}
export function BagPennant({
  id,
  children,
  random,
}: {
  id?: string | undefined;
  children: ReactNode;
  random?: (() => void) | undefined;
}) {
  return (
    <div className="bag-pennant">
      {id && <CharacterToken character={getCharacter(id)} size={38} />}
      <strong className="grow">{children}</strong>
      {random && (
        <button onClick={random} type="button">
          Random
        </button>
      )}
    </div>
  );
}

// Display in sheet order without changing the deal, hand picks or duplicate tokens.
export function BagSummary({
  script,
  ids,
  extras,
  clear,
  count,
  children,
  remove,
}: {
  script: Script;
  ids: readonly string[];
  extras: readonly string[];
  count?: number;
  clear?: (() => void) | undefined;
  children: ReactNode;
  remove: (id: string) => void;
}) {
  const [asking, ask] = useState(false);
  const teams = ['townsfolk', 'outsider', 'minion', 'demon', 'traveller'];
  const ordered = [...ids].sort(
    (a, b) =>
      teams.indexOf(getCharacter(a).team) - teams.indexOf(getCharacter(b).team) ||
      script.characterIds.indexOf(a) - script.characterIds.indexOf(b),
  );
  return (
    <section className="bag-summary">
      <h2>
        In the bag{' '}
        {count != null && (
          <small>
            {ids.length} / {count}
          </small>
        )}
      </h2>
      <div className="summary-choices">
        {ordered.map((id, i) => {
          const c = getCharacter(id);
          const icon = <CharacterToken character={c} size={34} />;
          return c.team === 'traveller' ? (
            <span key={i}>{icon}</span>
          ) : (
            <button key={i} aria-label={'Remove ' + c.name} onClick={() => remove(id)}>
              {icon}
            </button>
          );
        })}
        {!ids.length && <span className="muted">Pick characters or tap Random.</span>}
        <div className="summary-buttons">
          {clear && (
            <button disabled={!ids.length} onClick={() => ask(true)}>
              Clear bag
            </button>
          )}
          {children}
        </div>
      </div>
      {extras.length > 0 && (
        <div className="summary-effects">
          <strong>Fabled &amp; Loric</strong>
          {extras.map((id) => (
            <CharacterToken key={id} character={getCharacter(id)} size={34} />
          ))}
        </div>
      )}
      {asking && clear && (
        <Sheet label="Clear bag" onClose={() => ask(false)}>
          <h2>Clear this bag?</h2>
          <p>Remove the characters and their setup choices?</p>
          <button
            className="primary"
            onClick={() => {
              ask(false);
              clear();
            }}
          >
            Clear bag
          </button>
          <button onClick={() => ask(false)}>Keep it</button>
        </Sheet>
      )}
    </section>
  );
}
