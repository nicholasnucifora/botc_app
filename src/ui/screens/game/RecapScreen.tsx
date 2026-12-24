import { Fragment } from 'react';
import { usePlayerPhotos } from '../../../app/friends';
import { useNavigation } from '../../../app/navigation';
import { savedScript } from '../../../app/persistence/saveFormat';
import { who } from '../../../engine/day/note';
import type { RecapEntry } from '../../../engine/history/recap';
import type { Phase } from '../../../engine/model/state';
import { seatedPlayers } from '../../../engine/selectors/players';
import { Avatar } from '../../components/Avatar';
import { GrimoireView } from '../../components/GrimoireView';
import { NoteParts } from '../../components/NoteParts';
import { RecapBeat } from '../../components/RecapBeat';
import { remindersFor } from '../../components/grimoireSeat';
import { MvpAward } from './MvpAward';
import { RecapPage } from './RecapPage';
import { ReviewStoryteller } from './ReviewStoryteller';
import { phaseLabel } from './phaseLabel';
import { useRecap } from './useRecap';

/**
 * Looking back over a finished game: the grimoire as it began, to tell everyone who was who, then
 * everything that happened, night by night and day by day, to skim for the good bits. Stepping
 * through it one thing at a time is there at the end, for whoever wants it.
 */
export function RecapScreen({ gameId }: { gameId: string }) {
  const navigate = useNavigation((s) => s.navigate);
  const recap = useRecap(gameId);
  const { game, entries, storytellerName } = recap;
  const ending = entries.at(-1);
  const winner = ending?.winner;

  return (
    <RecapPage
      title="Game review"
      recap={recap}
      {...(game && {
        under: (
          <>
            {savedScript(game).name}
            {winner && (
              <>
                {' · '}
                <span className={winner === 'good' ? 'good-text' : 'evil-text'}>
                  {winner === 'good' ? 'Good' : 'Evil'} won
                </span>
              </>
            )}
          </>
        ),
      })}
    >
      {(start) => (
        <>
          {ending?.state.result && (
            <ReviewStoryteller
              key={`storyteller-${game?.updatedAt}`}
              person={ending.state.storyteller}
              onSave={recap.recordStoryteller}
            />
          )}
          {ending?.state.knaves && (
            <ReviewStoryteller person={ending.state.knaves.second} onSave={null} />
          )}
          <section className="recap-grimoire">
            <GrimoireView
              state={start.state}
              storytellerName={storytellerName}
              bluffs="show"
              showRoles
            />
            <Aside entries={entries} start={start} />
          </section>
          {byPhase(entries.slice(1)).map(({ phase, entries: beats }) => (
            <section key={phaseLabel(phase)} className="recap-phase">
              <h2 className={`recap-heading ${phase.kind}`}>
                <PhaseIcon kind={phase.kind} />
                {phaseLabel(phase)}
              </h2>
              {beats.map((entry, i) =>
                entry.kind === 'over' ? (
                  <Ending key={i} entry={entry} />
                ) : (
                  <RecapBeat key={i} entry={entry} />
                ),
              )}
            </section>
          ))}
          {ending?.kind === 'over' && (
            <MvpAward key={game?.updatedAt} state={ending.state} onChoose={recap.chooseMvp} />
          )}
          <button className="list-button" onClick={() => navigate({ name: 'recapSteps', gameId })}>
            <span className="action-text">
              Step through it
              <span className="action-hint">One thing at a time, with the grimoire as it was</span>
            </span>
            <span aria-hidden="true">›</span>
          </button>
        </>
      )}
    </RecapPage>
  );
}

/**
 * Under the grimoire: what isn't in the circle. Who was the red herring (or the Evil Twin's twin),
 * who made the prepared bag, who joined later.
 */
function Aside({ entries, start }: { entries: readonly RecapEntry[]; start: RecapEntry }) {
  const maker = start.state.preparedBagBy;
  const { maker: photo } = usePlayerPhotos(
    maker ? [{ id: 'maker', rosterId: maker.rosterId }] : [],
  );
  const joined = entries.filter((e) => e.kind === 'joined');
  const reminders = seatedPlayers(start.state).flatMap((player) =>
    remindersFor(player, start.state).map((reminder) => ({ ...reminder, player })),
  );
  if (!maker && joined.length === 0 && reminders.length === 0) return null;
  return (
    <div className="recap-aside">
      {reminders.map(({ key, label, player }) => (
        <span key={`${player.id}-${key}`}>
          {label}: <NoteParts parts={[who(player)]} state={start.state} />
        </span>
      ))}
      {maker && (
        <span>
          Bag made by:{' '}
          <span className="note-player">
            <Avatar name={maker.name} {...(photo && { photo })} size={24} />
            <strong>{maker.name}</strong>
          </span>
        </span>
      )}
      {joined.length > 0 && (
        <span>
          Joined later:{' '}
          {joined.map((entry, i) => (
            <Fragment key={i}>
              {i > 0 && ', '}
              <NoteParts parts={entry.playerIds.map((id) => who(id))} state={entry.state} />
            </Fragment>
          ))}
        </span>
      )}
    </div>
  );
}

/** Who won, and how. */
function Ending({ entry: { winner, lines, state } }: { entry: RecapEntry }) {
  const [result, ...how] = lines;
  return (
    <div className={`card win-card recap-ending ${winner}`}>
      <strong className="recap-winner">
        <NoteParts parts={result!} state={state} />
      </strong>
      {how.map((line, i) => (
        <span key={i}>
          <NoteParts parts={line} state={state} />
        </span>
      ))}
    </div>
  );
}

function PhaseIcon({ kind }: { kind: Phase['kind'] }) {
  return (
    <svg className="phase-icon" viewBox="0 0 24 24" aria-hidden="true">
      {kind === 'night' ? (
        <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
      ) : (
        <>
          <circle cx="12" cy="12" r="4.5" />
          <path
            className="rays"
            d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"
          />
        </>
      )}
    </svg>
  );
}

/** The story in its nights and days. */
function byPhase(entries: readonly RecapEntry[]): Array<{ phase: Phase; entries: RecapEntry[] }> {
  const sections: Array<{ phase: Phase; entries: RecapEntry[] }> = [];
  for (const entry of entries) {
    const last = sections[sections.length - 1];
    if (last && phaseLabel(last.phase) === phaseLabel(entry.phase)) last.entries.push(entry);
    else sections.push({ phase: entry.phase, entries: [entry] });
  }
  return sections;
}
