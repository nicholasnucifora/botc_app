import { DesignSwitch } from '../../components/DesignSwitch';
import type { ReactNode } from 'react';
import { useNavigation } from '../../../app/navigation';
import type { RecapEntry } from '../../../engine/history/recap';
import type { Recap } from './useRecap';

/** A page about a finished game: its header, and what to say until (or unless) there's a game. */
export function RecapPage({
  title,
  under,
  recap: { game, missing, entries },
  children,
}: {
  title: string;
  /** Smaller, under the title. */
  under?: ReactNode;
  recap: Recap;
  /** What to show, given where it all starts: the grimoire as the game began. */
  children: (start: RecapEntry) => ReactNode;
}) {
  const back = useNavigation((s) => s.back);
  const [start] = entries;
  return (
    <main className="screen">
      <header className="screen-header">
        <button className="back-button" onClick={back} aria-label="Back">
          ‹
        </button>
        <div className="grow">
          <h1>{title}</h1>
          {under && (
            <p className="muted" style={{ margin: 0 }}>
              {under}
            </p>
          )}
        </div>
        <DesignSwitch />
      </header>
      {missing ? (
        <p className="card">This game isn't on this device any more.</p>
      ) : !game ? (
        <p className="muted">Loading…</p>
      ) : !start ? (
        <p className="card">Nothing to review yet.</p>
      ) : (
        children(start)
      )}
    </main>
  );
}
