import { useMemo, useState } from 'react';
import { formatDuration } from '../../app/gameLog';
import { viewingOnly } from '../../app/hostSession';
import { useNavigation } from '../../app/navigation';
import { scriptName } from '../../data/scripts';
import {
  storytellerStats,
  type PlayedGame,
  type StorytellerStats,
} from '../../engine/history/stats';
import type { PersonRef } from '../../engine/model/state';
import { Avatar } from '../components/Avatar';
import { Sheet } from '../components/Sheet';
import { MiniTile, SplitBar, Tile } from './StatsParts';
import { hours, percent } from './statsFormat';

type Person = { name: string; photo: string | null };
const time = (ms: number | null) => (ms === null ? '–' : formatDuration(ms));
const gameCount = (n: number) => (n === 1 ? '1 game' : `${n} games`);
const share = (n: number, of: number) => `${n} of ${of} · ${percent(n, of)}`;

interface Comparison {
  label: string;
  score: (row: StorytellerStats) => number | null;
  /** When sorting by a measure already shown in the row, keep hosting time visible too. */
  detail?: (row: StorytellerStats) => string;
}
const comparisons: Comparison[] = [
  { label: 'Time hosting', score: (r) => r.hosting },
  { label: 'Games hosted', score: (r) => r.games },
  {
    label: 'Average game',
    score: (r) => r.averageDuration,
    detail: (r) => time(r.averageDuration),
  },
  {
    label: 'Average players',
    score: (r) => r.averageSize,
    detail: (r) => r.averageSize.toFixed(1),
  },
  { label: 'Player-hours', score: (r) => r.playerTime, detail: (r) => hours(r.playerTime) },
  { label: 'Good win rate', score: (r) => r.good / r.games },
  { label: 'Evil win rate', score: (r) => r.evil / r.games },
  { label: 'Final 3 rate', score: (r) => r.finalThree / r.games },
];

export function StorytellerPanel({
  games,
  history,
  person,
}: {
  games: PlayedGame[];
  history: PlayedGame[];
  person: (p: PersonRef) => Person;
}) {
  const { rows, unknown, known, timed, hosting, playerTime } = useMemo(
    () => storytellerStats(games, history),
    [games, history],
  );
  const [order, setOrder] = useState(0);
  const [key, setKey] = useState<string | null>(null);
  const selected = rows.find((r) => r.key === key);
  const missing = unknown > 0 && <MissingGames games={games.filter((g) => !g.storyteller)} />;
  if (!rows.length && missing) return missing;
  if (!rows.length)
    return (
      <p className="card muted">
        No Storyteller was recorded for {games.length === 1 ? 'this game' : 'these games'}. Try
        another script or time period.
      </p>
    );
  const metric = comparisons[order]!;
  const sorted = [...rows].sort(
    (a, b) =>
      (metric.score(b) ?? -1) - (metric.score(a) ?? -1) ||
      b.games - a.games ||
      person(a).name.localeCompare(person(b).name),
  );

  return (
    <>
      <section className="card stats-card story-overview" aria-label="Hosting totals">
        <div className="stat-tiles">
          <Tile label="Games hosted" value={String(known)} />
          <Tile label="Time hosting" value={time(hosting)} />
          <Tile label="Player-hours" value={hours(playerTime)} />
        </div>
        <p className="stats-note muted">
          An hour with 8 players adds 8 player-hours. Late arrivals and early departures count for
          the time they played.
        </p>
        {games.some((g) => g.secondStoryteller) && (
          <p className="stats-note muted">
            Shared games count once here. Both Storytellers get the full time and result below.
          </p>
        )}
        {missing}
        {timed < known && (
          <p className="stats-note muted">
            Times are available for {timed} of {known} games.
          </p>
        )}
      </section>
      <section className="stats-section" aria-label="Compare Storytellers">
        <div className="story-heading">
          <h2>Storytellers</h2>
          <label className="row">
            <span className="muted">Sort by</span>
            <select
              className="rank-metric"
              value={order}
              onChange={(e) => setOrder(Number(e.target.value))}
            >
              {comparisons.map((m, i) => (
                <option key={m.label} value={i}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="story-list">
          {sorted.map((row) => {
            const { name, photo } = person(row);
            return (
              <button key={row.key} className="story-row" onClick={() => setKey(row.key)}>
                <span className="story-person">
                  <Avatar name={name} size={38} {...(photo && { photo })} />
                  <span className="story-label">
                    <strong className="rank-name">{name}</strong>
                    <small>{gameCount(row.games)}</small>
                  </span>
                </span>
                <span className="story-label story-score">
                  <strong>{metric.detail ? metric.detail(row) : time(row.hosting)}</strong>
                  <small>{metric.detail ? metric.label : 'Time hosting'}</small>
                </span>
                <Outcomes row={row} />
                <span className="story-label story-final">
                  <strong>{share(row.finalThree, row.games)}</strong>
                  <small>Reached final 3</small>
                </span>
                <span aria-hidden="true" className="story-more">
                  ›
                </span>
              </button>
            );
          })}
        </div>
        <p className="stats-note muted">
          Tap a Storyteller for table sizes, timings and scripts. Final 3 counts games that reached
          three living players, excluding Travellers.
        </p>
      </section>
      {selected && (
        <StorytellerSheet row={selected} person={person(selected)} close={() => setKey(null)} />
      )}
    </>
  );
}

function MissingGames({ games }: { games: PlayedGame[] }) {
  const navigate = useNavigation((s) => s.navigate);
  const [open, setOpen] = useState(false);
  const review = (game: PlayedGame) => {
    setOpen(false);
    navigate({ name: 'recap', gameId: game.id });
  };
  if (viewingOnly())
    return (
      <p className="stats-note muted">{gameCount(games.length)} without a recorded Storyteller</p>
    );
  return (
    <>
      <button
        className="quiet-link"
        onClick={() => (games.length === 1 ? review(games[0]!) : setOpen(true))}
      >
        Review {gameCount(games.length)} missing a Storyteller
      </button>
      {open && (
        <Sheet label="Missing Storytellers" onClose={() => setOpen(false)}>
          <h2>Missing Storytellers</h2>
          {[...games]
            .sort((a, b) => b.endedAt - a.endedAt)
            .map((game) => (
              <button key={game.id} className="list-button" onClick={() => review(game)}>
                <span className="action-text">
                  {game.customName ?? scriptName(game.scriptId)}
                  <span className="action-hint">
                    {new Date(game.endedAt).toLocaleString(undefined, {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}{' '}
                    · {game.winner === 'good' ? 'Good' : 'Evil'} won
                  </span>
                </span>
                <span aria-hidden="true">›</span>
              </button>
            ))}
          <button onClick={() => setOpen(false)}>Close</button>
        </Sheet>
      )}
    </>
  );
}

function Outcomes({ row }: { row: StorytellerStats }) {
  return (
    <span className="story-outcomes">
      <span className="win-split-labels">
        <span className="good-text">
          Good {row.good} · {percent(row.good, row.games)}
        </span>
        <span className="evil-text">
          Evil {row.evil} · {percent(row.evil, row.games)}
        </span>
      </span>
      <SplitBar good={row.good} evil={row.evil} />
    </span>
  );
}

function StorytellerSheet({
  row,
  person: { name, photo },
  close,
}: {
  row: StorytellerStats;
  person: Person;
  close: () => void;
}) {
  return (
    <Sheet label={`${name} as Storyteller`} onClose={close} tall>
      <div className="story-sheet">
        <div className="row">
          <Avatar name={name} size={48} {...(photo && { photo })} />
          <div className="grow">
            <h2>{name}</h2>
            <span className="muted">{gameCount(row.games)} as Storyteller</span>
          </div>
        </div>
        <Outcomes row={row} />
        <div className="mini-tiles">
          <MiniTile label="Time hosting" value={time(row.hosting)} />
          <MiniTile label="Average game" value={time(row.averageDuration)} />
          <MiniTile label="Average players" value={row.averageSize.toFixed(1)} />
          <MiniTile label="Largest game" value={`${row.largest} players`} />
          <MiniTile label="Player-hours" value={hours(row.playerTime)} />
          <MiniTile label="Average days" value={row.averageDays.toFixed(1)} />
          <MiniTile label="Reached final 3" value={share(row.finalThree, row.games)} />
          <MiniTile
            label="Good wins from final 3"
            value={row.finalThree ? share(row.goodFromThree, row.finalThree) : '–'}
          />
        </div>
        <p className="stats-note muted">
          Player counts include Travellers.{' '}
          {row.timed < row.games && (
            <>
              Times cover {row.timed} of {row.games} games.
            </>
          )}
        </p>
        <h3 className="section-title">Scripts hosted</h3>
        {row.scripts.map((s) => (
          <div key={s.id} className="row">
            <span className="grow">{s.customName ?? scriptName(s.id)}</span>
            <strong>{gameCount(s.count)}</strong>
          </div>
        ))}
        <button onClick={close}>Close</button>
      </div>
    </Sheet>
  );
}
