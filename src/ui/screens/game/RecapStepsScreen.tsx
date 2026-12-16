import { useState } from 'react';
import { GrimoireView } from '../../components/GrimoireView';
import { RecapBeat } from '../../components/RecapBeat';
import { MvpAward } from './MvpAward';
import { RecapPage } from './RecapPage';
import { phaseLabel } from './phaseLabel';
import { useRecap } from './useRecap';

/**
 * A finished game one thing at a time, each with the grimoire as it was just after, to walk the
 * table through what really happened.
 */
export function RecapStepsScreen({ gameId }: { gameId: string }) {
  const recap = useRecap(gameId);
  const { entries, storytellerName } = recap;
  const [index, setIndex] = useState(0);
  const current = Math.min(index, entries.length - 1);

  return (
    <RecapPage title="Step by step" recap={recap}>
      {(start) => {
        const entry = entries[current] ?? start;
        return (
          <>
            <div className="recap-progress">
              <span className="muted">
                {phaseLabel(entry.phase)} · {current + 1} of {entries.length}
              </span>
              <div className="progress-bar" aria-hidden="true">
                <span style={{ width: `${((current + 1) / entries.length) * 100}%` }} />
              </div>
            </div>
            <section className="card">
              <RecapBeat entry={entry} large />
            </section>
            {entry.kind === 'over' && (
              <MvpAward
                key={recap.game?.updatedAt}
                state={entry.state}
                onChoose={recap.chooseMvp}
              />
            )}
            <GrimoireView
              state={entry.state}
              storytellerName={storytellerName}
              bluffs={entry.kind === 'start' ? 'show' : 'none'}
              seat={(p) => (entry.playerIds.includes(p.id) ? { ring: 'actor' } : {})}
            />
            <div className="sticky-actions" style={{ flexDirection: 'row' }}>
              <button
                className="grow"
                onClick={() => setIndex(current - 1)}
                disabled={current === 0}
                style={{ opacity: current === 0 ? 0.4 : 1 }}
              >
                Back
              </button>
              <button
                className="grow primary"
                onClick={() => setIndex(current + 1)}
                disabled={current === entries.length - 1}
                style={{ opacity: current === entries.length - 1 ? 0.4 : 1 }}
              >
                Next
              </button>
            </div>
          </>
        );
      }}
    </RecapPage>
  );
}
