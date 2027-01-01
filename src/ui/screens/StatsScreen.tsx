import { useRedesign } from '../redesign';
import { PageHeading } from '../components/PageLayouts';
import { useHighlightedPlayer } from '../hooks/useHighlightedPlayer';
import { PlayerHighlight } from '../components/PlayerHighlight';
import { viewingOnly } from '../../app/hostSession';
import { Icon } from '../components/LineIcon';
import { DesignSwitch } from '../components/DesignSwitch';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useBackgroundSync } from '../../app/backgroundSync';
import { useFriends } from '../../app/friends';
import { finishedGame, formatDuration } from '../../app/gameLog';
import { useNavigation } from '../../app/navigation';
import { listGames } from '../../app/persistence/db';
import { findCharacter } from '../../data/characters';
import { SCRIPT_LISTINGS, scriptName } from '../../data/scripts';
import {
  MIN_TREND_GAMES,
  ENDING_LABELS,
  gameNights,
  gameStats,
  type PlayedGame,
  type PlayerStats,
  type Stats,
} from '../../engine/history/stats';
import type { PersonRef } from '../../engine/model/state';
import { Bar, MiniTile, SplitBar, Swatch, TeamLegend, Tile } from './StatsParts';
import { percent } from './statsFormat';
import { StorytellerPanel } from './StorytellerPanel';
import { WinRateChart } from './WinRateChart';
import { Avatar } from '../components/Avatar';
import { CharacterToken } from '../components/CharacterToken';
import { Sheet } from '../components/Sheet';

/**
 * Stats from every finished game on this phone (deleted games are gone for good): who wins,
 * who dies first, who makes the final three, and a few records.
 */
export function StatsScreen() {
  const modern = useRedesign();
  const sections = ['Rankings', 'Win rate', 'Records'] as const;
  const [section, chooseSection] = useState<(typeof sections)[number]>('Rankings');
  const guest = modern && viewingOnly();
  const marked = useHighlightedPlayer();
  const back = useNavigation((s) => s.back);
  const all = usePlayedGames();
  const person = usePeople();
  const [view, setView] = useState<'players' | 'storytellers'>('players');
  const [scriptId, setScriptId] = useState<string | null>(null);
  const [period, setPeriod] = useState<Period>('all');
  const [openKey, setOpenKey] = useState<string | null>(null);

  const nights = useMemo(() => gameNights(all ?? []), [all]);
  const inPeriod = useMemo(
    () => (period === 'latest' ? (nights[nights.length - 1] ?? []) : (all ?? [])),
    [all, nights, period],
  );
  // Give each player the same chart colour as the filters change.
  const allStats = useMemo(() => gameStats(all ?? []), [all]);
  const stats = useMemo(
    () =>
      period === 'all' && !scriptId
        ? allStats
        : gameStats(scriptId ? inPeriod.filter((g) => g.scriptId === scriptId) : inPeriod),
    [allStats, inPeriod, period, scriptId],
  );
  const scripts = new Map(
    SCRIPT_LISTINGS.filter((s) => s.status === 'ready').map((s) => [s.id, s.name]),
  );
  for (const game of all ?? [])
    if (!scripts.has(game.scriptId))
      scripts.set(game.scriptId, game.customName ?? scriptName(game.scriptId));
  const open = stats.players.find((p) => p.key === openKey);

  const mine = guest && marked ? stats.players.find((p) => p.rosterId === marked.id) : undefined;
  const tabs = (
    <div className="segmented compact" role="group" aria-label="Stats for">
      <button aria-pressed={view === 'players'} onClick={() => setView('players')}>
        Players
      </button>
      <button aria-pressed={view === 'storytellers'} onClick={() => setView('storytellers')}>
        Storytellers
      </button>
    </div>
  );
  return (
    <main
      className={modern ? 'screen stats redesigned records' : 'screen stats'}
      data-layout={modern ? 'Overview' : undefined}
    >
      {modern ? (
        <>
          <PageHeading title="Stats" back={back} />
          {tabs}
        </>
      ) : (
        <header className="screen-header stats-header">
          <button className="back-button" onClick={back} aria-label="Back">
            ‹
          </button>
          <h1 className="grow">Stats</h1>
          {tabs}
          <DesignSwitch />
        </header>
      )}
      {guest && view === 'players' && <PlayerHighlight />}
      {all === null ? (
        <p className="muted">Adding up your games…</p>
      ) : all.length === 0 ? (
        <p className="card muted" style={{ margin: 0 }}>
          Stats come from finished games. Finish a game and they'll show up here.
        </p>
      ) : (
        <>
          <section className="stats-filters" aria-label="Which games">
            {modern ? (
              <select
                className="script-filter"
                aria-label="Script"
                value={scriptId ?? ''}
                onChange={(e) => setScriptId(e.target.value || null)}
              >
                <option value="">All scripts ({inPeriod.length})</option>
                {[...scripts].map(([id, name]) => {
                  const n = inPeriod.filter((g) => g.scriptId === id).length;
                  return (
                    <option key={id} value={id} disabled={!n && scriptId !== id}>
                      {name} ({n})
                    </option>
                  );
                })}
              </select>
            ) : (
              <div className="chip-row" role="group" aria-label="Script">
                <FilterChip
                  label="All scripts"
                  count={inPeriod.length}
                  selected={scriptId === null}
                  onClick={() => setScriptId(null)}
                />
                {[...scripts].map(([id, name]) => (
                  <FilterChip
                    key={id}
                    label={name}
                    count={inPeriod.filter((g) => g.scriptId === id).length}
                    selected={scriptId === id}
                    onClick={() => setScriptId(id)}
                  />
                ))}
              </div>
            )}
            <div className="segmented" role="group" aria-label="When">
              <button aria-pressed={period === 'all'} onClick={() => setPeriod('all')}>
                All time
              </button>
              <button aria-pressed={period === 'latest'} onClick={() => setPeriod('latest')}>
                Latest night
              </button>
            </div>
          </section>
          {stats.games.length === 0 ? (
            <p className="card muted" style={{ margin: 0 }}>
              No {scriptId ? `${scripts.get(scriptId) ?? scriptName(scriptId)} ` : ''}games
              {period === 'latest' ? ' on the latest game night' : ' yet'}.
            </p>
          ) : view === 'storytellers' ? (
            <StorytellerPanel games={stats.games} history={allStats.games} person={person} />
          ) : (
            <>
              {guest &&
                marked &&
                (mine ? (
                  <button className="my-record" onClick={() => setOpenKey(mine.key)}>
                    <span>
                      <strong>{percent(mine.wins, mine.games)}</strong> win rate
                    </span>
                    <span>
                      {mine.wins} of {mine.games} won
                    </span>
                    <span>{mine.mvps} MVP</span>
                    <Icon name="next" size={15} />
                  </button>
                ) : (
                  <p className="muted stats-note">No games for {marked.name} in this selection.</p>
                ))}
              <div className="stats-sections">
                <Overview stats={stats} period={period} person={person} />
                {modern && (
                  <div
                    className="segmented three stats-views"
                    role="group"
                    aria-label="Player statistics"
                  >
                    {sections.map((name) => (
                      <button
                        key={name}
                        aria-pressed={name === section}
                        onClick={() => chooseSection(name)}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                )}
                <div className="stats-view" hidden={modern && section !== 'Rankings'}>
                  <Leaderboard mine={mine} stats={stats} person={person} onOpen={setOpenKey} />
                </div>
                {(!modern || section === 'Records') && (
                  <>
                    <FunFacts stats={stats} person={person} />
                    <div className="stats-breakdowns">
                      <Endings stats={stats} />
                      {stats.demons.length > 0 && <Demons stats={stats} />}
                    </div>
                  </>
                )}
                <div className="stats-view" hidden={modern && section !== 'Win rate'}>
                  <WinRateChart
                    stats={stats}
                    everyone={allStats.players}
                    person={person}
                    mine={mine?.key}
                  />
                  {modern && !stats.players.some((p) => p.games >= MIN_TREND_GAMES) && (
                    <p className="trend-empty">
                      Win rate over time appears once someone has played {MIN_TREND_GAMES} games in
                      this selection.
                    </p>
                  )}
                </div>
              </div>
            </>
          )}
        </>
      )}
      {view === 'players' && open && (
        <PlayerSheet player={open} person={person} onClose={() => setOpenKey(null)} />
      )}
    </main>
  );
}

type Period = 'all' | 'latest';

/** Every finished game on this phone, summed up. Null while loading. */
function usePlayedGames(): PlayedGame[] | null {
  const [games, setGames] = useState<PlayedGame[] | null>(null);
  const revision = useBackgroundSync((s) => s.revision);
  useEffect(() => {
    let cancelled = false;
    void listGames().then((list) => {
      if (cancelled) return;
      setGames(
        list.flatMap(({ game }) => {
          const played = game && finishedGame(game);
          return played ? [played] : [];
        }),
      );
    });
    return () => {
      cancelled = true;
    };
  }, [revision]);
  return games;
}

/** How a player is shown: their name and photo from the friends list, if they're on it. */
interface Person {
  name: string;
  photo: string | null;
}

function usePeople(): (player: PersonRef) => Person {
  const friends = useFriends((s) => s.friends);
  const load = useFriends((s) => s.load);
  useEffect(() => {
    if (friends === null) void load();
  }, [friends, load]);
  return useCallback(
    (player: PersonRef) => {
      const friend = player.rosterId ? friends?.find((f) => f.id === player.rosterId) : undefined;
      return { name: friend?.name ?? player.name, photo: friend?.photo ?? null };
    },
    [friends],
  );
}

function FilterChip({
  label,
  count,
  selected,
  onClick,
}: {
  label: string;
  count: number;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className={`chip${selected ? ' selected' : ''}`}
      aria-pressed={selected}
      disabled={count === 0 && !selected}
      onClick={onClick}
    >
      {label} ({count})
    </button>
  );
}

/** The games at a glance: how many, how long, who won, and each game as a square. */
function Overview({
  stats,
  period,
  person,
}: {
  stats: Stats;
  period: Period;
  person: (player: PlayerStats) => Person;
}) {
  const navigate = useNavigation((s) => s.navigate);
  const modern = useRedesign();
  const [expanded, expand] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const { games } = stats;
  const game = games.find((g) => g.id === selected);
  const recipient =
    game && stats.players.find((p) => p.results.some((r) => r.gameId === game.id && r.mvp));
  const mvp = recipient && person(recipient);
  // Dated by the first game: the latest night's last game may end after midnight.
  const since = dateLabel(games[0]!.endedAt);

  return (
    <section className="card stats-card" aria-label="Overview">
      <p className="muted stats-when">{period === 'latest' ? since : `Since ${since}`}</p>
      <div className="stat-tiles">
        <Tile label={games.length === 1 ? 'Game' : 'Games'} value={String(games.length)} />
        {stats.timePlayed > 0 && (
          <Tile label="Time played" value={formatDuration(stats.timePlayed)} />
        )}
        {stats.averageDuration !== null && (
          <Tile label="Average game" value={formatDuration(stats.averageDuration)} />
        )}
      </div>
      <div className="win-split">
        <SplitBar good={stats.goodWins} evil={stats.evilWins} tall />
        <div className="win-split-labels">
          <span>
            <Swatch tone="good" />
            Good won <strong>{stats.goodWins}</strong>{' '}
            <span className="muted">· {percent(stats.goodWins, games.length)}</span>
          </span>
          <span>
            <Swatch tone="evil" />
            Evil won <strong>{stats.evilWins}</strong>{' '}
            <span className="muted">· {percent(stats.evilWins, games.length)}</span>
          </span>
        </div>
      </div>
      {modern && (
        <button
          className="results-toggle"
          aria-expanded={expanded}
          onClick={() => expand(!expanded)}
        >
          {expanded ? 'Hide game results' : 'Game results'}
          <Icon name="next" size={15} />
        </button>
      )}
      {(!modern || expanded) && (
        <>
          <div className="results-strip" role="group" aria-label="Who won each game, oldest first">
            {gameNights(games).map((night) => (
              <span key={night[0]!.id} className="results-night">
                {night.map((g) => (
                  <button
                    key={g.id}
                    className={`result-square ${g.winner}`}
                    aria-pressed={g.id === selected}
                    aria-label={`${dateLabel(g.endedAt)}: ${g.winner} won`}
                    onClick={() => setSelected(g.id === selected ? null : g.id)}
                  />
                ))}
              </span>
            ))}
          </div>
          {game ? (
            <div className="game-detail">
              <div className="grow">
                <span className={game.winner === 'good' ? 'good-text' : 'evil-text'}>
                  {game.winner === 'good' ? 'Good' : 'Evil'} won
                </span>
                : {ENDING_LABELS[game.ending]}
                <div className="muted" style={{ fontSize: '0.85rem' }}>
                  {dateLabel(game.endedAt)} · {game.customName ?? scriptName(game.scriptId)} ·{' '}
                  {game.playerCount} players
                  {game.duration !== null && ` · ${formatDuration(game.duration)}`}
                </div>
                {mvp && (
                  <span className="mvp-result">
                    <strong>★ MVP</strong>{' '}
                    <Avatar name={mvp.name} {...(mvp.photo && { photo: mvp.photo })} size={24} />
                    {mvp.name}
                  </span>
                )}
              </div>
              <button className="chip" onClick={() => navigate({ name: 'recap', gameId: game.id })}>
                Review ›
              </button>
            </div>
          ) : (
            <p className="muted stats-note">
              Each square is a game, oldest first, with a gap between game nights. Tap one to see
              it.
            </p>
          )}
        </>
      )}
    </section>
  );
}

type MetricId =
  'mvps' | 'wins' | 'killedFirst' | 'executedFirst' | 'finalThree' | 'evil' | 'played';

interface Metric {
  id: MetricId;
  label: string;
  /** What it counts. */
  about: string;
  count: (player: PlayerStats) => number;
}

const METRICS: readonly Metric[] = [
  { id: 'wins', label: 'Wins', about: 'Games their team won.', count: (p) => p.wins },
  {
    id: 'mvps',
    label: 'MVP',
    about: 'Awards from the Storyteller, one per game.',
    count: (p) => p.mvps,
  },
  {
    id: 'killedFirst',
    label: 'Killed first',
    about: 'The first to die at night.',
    count: (p) => p.killedFirst,
  },
  {
    id: 'executedFirst',
    label: 'Executed first',
    about: 'The first player executed.',
    count: (p) => p.executedFirst,
  },
  {
    id: 'finalThree',
    label: 'Final 3',
    about: "Still alive when only 3 players were left (Travellers don't count).",
    count: (p) => p.finalThree,
  },
  {
    id: 'evil',
    label: 'Evil',
    about: 'Games they played on the evil team.',
    count: (p) => p.evil.games,
  },
  {
    id: 'played',
    label: 'Played',
    about: 'How many of the games they played.',
    count: (p) => p.games,
  },
];

interface Row {
  player: PlayerStats;
  count: number;
  /** Out of how many games. */
  of: number;
  rate: number;
}

/** Everyone ranked by one stat, as a percentage of their games or as a count. */
function Leaderboard({
  mine,
  stats,
  person,
  onOpen,
}: {
  stats: Stats;
  person: (player: PlayerStats) => Person;
  onOpen: (key: string) => void;
  mine: PlayerStats | undefined;
}) {
  const [metricId, setMetricId] = useState<MetricId>('wins');
  const [by, setBy] = useState<'rate' | 'count'>('rate');
  const metric = METRICS.find((m) => m.id === metricId)!;

  const rows: Row[] = stats.players.map((player) => {
    const count = metric.count(player);
    const of = metric.id === 'played' ? stats.games.length : player.games;
    return { player, count, of, rate: of > 0 ? count / of : 0 };
  });
  const order = (a: Row, b: Row) =>
    by === 'rate'
      ? b.rate - a.rate || b.count - a.count
      : b.count - a.count || (metric.id === 'mvps' ? 0 : b.rate - a.rate);
  const sorted = [...rows].sort(
    (a, b) => order(a, b) || person(a.player).name.localeCompare(person(b.player).name),
  );
  const splitFew =
    by === 'rate' && metric.id !== 'played' && rows.some((r) => r.player.games >= MIN_TREND_GAMES);
  const ranked = splitFew ? sorted.filter((r) => r.player.games >= MIN_TREND_GAMES) : sorted;
  const few = splitFew ? sorted.filter((r) => r.player.games < MIN_TREND_GAMES) : [];
  const scale = Math.max(1, ...rows.map((r) => r.count));

  const row = (r: Row, rank: number | null) => {
    const { name, photo } = person(r.player);
    const of = by === 'rate' ? r.of : scale;
    return (
      <li key={r.player.key}>
        <button
          className="rank-row"
          data-me={mine === r.player || undefined}
          onClick={() => onOpen(r.player.key)}
        >
          <span className="rank-number">{rank ?? ''}</span>
          <Avatar name={name} {...(photo && { photo })} size={36} />
          <span className="rank-body">
            <span className="rank-line">
              <span className="rank-name">
                {name}
                {mine === r.player && <small> · You</small>}
              </span>
              <span className="rank-value">
                {by === 'count' ? <strong>{r.count}</strong> : r.count} of {r.of} ·{' '}
                {by === 'rate' ? <strong>{percent(r.count, r.of)}</strong> : percent(r.count, r.of)}
              </span>
            </span>
            {metric.id === 'wins' ? (
              <Bar
                of={of}
                parts={[
                  { tone: 'good', value: r.player.good.wins },
                  { tone: 'evil', value: r.player.evil.wins },
                ]}
              />
            ) : (
              <Bar
                of={of}
                parts={[{ tone: metric.id === 'evil' ? 'evil' : 'accent', value: r.count }]}
              />
            )}
          </span>
        </button>
      </li>
    );
  };

  return (
    <section className="stats-section" aria-label="Players">
      <div className="rank-heading">
        <h2>Player rankings</h2>
        <select
          className="rank-metric"
          aria-label="Ranking statistic"
          value={metricId}
          onChange={(event) => {
            const next = event.target.value as MetricId;
            setMetricId(next);
            if (next === 'mvps') setBy('count');
          }}
        >
          {METRICS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
        <div className="segmented compact" role="group" aria-label="Rank by">
          <button aria-pressed={by === 'rate'} onClick={() => setBy('rate')}>
            By %
          </button>
          <button aria-pressed={by === 'count'} onClick={() => setBy('count')}>
            By count
          </button>
        </div>
      </div>
      <p className="muted stats-note">
        {metric.about} Tap someone for all their stats.
        {metric.id === 'wins' && (
          <span className="legend">
            <span>
              <Swatch tone="good" />
              as good
            </span>
            <span>
              <Swatch tone="evil" />
              as evil
            </span>
          </span>
        )}
      </p>
      <ol className="rank-list">{withRanks(ranked, order).map(([r, rank]) => row(r, rank))}</ol>
      {few.length > 0 && (
        <>
          <h3 className="stats-subtitle">Fewer than {MIN_TREND_GAMES} games</h3>
          <ol className="rank-list few">{few.map((r) => row(r, null))}</ol>
        </>
      )}
    </section>
  );
}

/** Rank numbers, shared by those level with the one above (1, 2, 2, 4). */
function withRanks(rows: readonly Row[], order: (a: Row, b: Row) => number): Array<[Row, number]> {
  const ranked: Array<[Row, number]> = [];
  rows.forEach((r, i) => {
    const above = ranked[i - 1];
    ranked.push([r, above && order(above[0], r) === 0 ? above[1] : i + 1]);
  });
  return ranked;
}

/** Records and oddities: streaks, favourite targets, the longest game. */
function FunFacts({ stats, person }: { stats: Stats; person: (player: PlayerStats) => Person }) {
  const facts: Array<{ label: string; value: ReactNode; detail: string }> = [];
  /** Whoever has the most of something (all of them, if level). */
  const most = (score: (p: PlayerStats) => number) => {
    const best = Math.max(0, ...stats.players.map(score));
    const names = stats.players.filter((p) => score(p) === best).map((p) => person(p).name);
    return { best, who: joinNames(names) };
  };
  const times = (n: number) => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
  const when = (g: PlayedGame) =>
    `${dateLabel(g.endedAt)} · ${g.customName ?? scriptName(g.scriptId)}`;

  const mvp = most((p) => p.mvps);
  if (mvp.best > 0) {
    const leaders = stats.players.filter((p) => p.mvps === mvp.best);
    facts.push({
      label: 'Most MVP awards',
      value: (
        <span className="mvp-leaders">
          {leaders.map((p) => {
            const { name, photo } = person(p);
            return (
              <span key={p.key}>
                <Avatar name={name} size={26} {...(photo && { photo })} />
                {name}
              </span>
            );
          })}
        </span>
      ),
      detail: `${mvp.best} ${mvp.best === 1 ? 'award' : 'awards'}${leaders.length > 1 ? ' each' : ''}`,
    });
  }
  const streak = most((p) => p.bestStreak);
  if (streak.best >= 2) {
    facts.push({
      label: 'Longest win streak',
      value: streak.who,
      detail: `${streak.best} in a row`,
    });
  }
  const demon = most((p) => p.demon);
  if (demon.best > 0) {
    facts.push({
      label: 'The Demon the most',
      value: demon.who,
      detail: `The Demon ${times(demon.best)}`,
    });
  }
  const target = most((p) => p.killedByDemon);
  if (target.best > 0) {
    facts.push({
      label: "The Demon's favourite",
      value: target.who,
      detail: `Killed by the Demon ${times(target.best)}`,
    });
  }
  const executed = most((p) => p.executed);
  if (executed.best > 0) {
    facts.push({
      label: 'Executed the most',
      value: executed.who,
      detail: `Executed ${times(executed.best)}`,
    });
  }
  const survivor = most((p) => p.aliveAtEnd);
  if (survivor.best > 0) {
    facts.push({
      label: 'Best survivor',
      value: survivor.who,
      detail: `Alive at the end ${times(survivor.best)}`,
    });
  }
  // Not counting Demons: every game has one (Trouble Brewing's is always the Imp).
  const dealt = stats.characters.filter((c) => findCharacter(c.characterId)?.team !== 'demon');
  const [character] = dealt;
  const def = character && findCharacter(character.characterId);
  if (character && def) {
    const level = dealt.filter((c) => c.count === character.count);
    facts.push({
      label: 'Most common character',
      value: (
        <span className="fact-character">
          {level.length === 1 && <CharacterToken character={def} size={28} tight />}
          {joinNames(level.map((c) => findCharacter(c.characterId)?.name ?? c.characterId))}
        </span>
      ),
      detail: `In ${character.count} ${character.count === 1 ? 'game' : 'games'}`,
    });
  }
  const { longest, shortest, mostDays, biggest } = stats;
  if (longest && longest.duration !== null) {
    facts.push({
      label: 'Longest game',
      value: formatDuration(longest.duration),
      detail: when(longest),
    });
  }
  if (shortest && shortest.duration !== null && shortest !== longest) {
    facts.push({
      label: 'Quickest game',
      value: formatDuration(shortest.duration),
      detail: when(shortest),
    });
  }
  if (mostDays && mostDays.days >= 2) {
    facts.push({ label: 'Most days', value: `${mostDays.days} days`, detail: when(mostDays) });
  }
  if (biggest && stats.games.some((g) => g.playerCount < biggest.playerCount)) {
    facts.push({
      label: 'Biggest game',
      value: `${biggest.playerCount} players`,
      detail: when(biggest),
    });
  }
  if (facts.length === 0) return null;

  return (
    <section className="stats-section" aria-label="Fun facts">
      <h2>Fun facts</h2>
      <div className="fact-grid">
        {facts.map((f) => (
          <div key={f.label} className="card fact">
            <span className="fact-label">{f.label}</span>
            <span className="fact-value">{f.value}</span>
            <span className="fact-detail">{f.detail}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

/** How games were won, most common first, coloured by the team that won. */
function Endings({ stats }: { stats: Stats }) {
  const most = Math.max(1, ...stats.endings.map((e) => e.count));
  return (
    <section className="card stats-card" aria-label="How games were won">
      <div className="row">
        <h2 className="section-title grow" style={{ margin: 0 }}>
          How games were won
        </h2>
        <TeamLegend />
      </div>
      <ul className="bar-list">
        {stats.endings.map((e) => (
          <li key={`${e.ending} ${e.winner}`}>
            <span className="bar-line">
              <span>{ENDING_LABELS[e.ending]}</span>
              <span className="bar-value">{e.count}</span>
            </span>
            <Bar of={most} parts={[{ tone: e.winner, value: e.count }]} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Each Demon dealt, and how often evil won with it. */
function Demons({ stats }: { stats: Stats }) {
  return (
    <section className="card stats-card" aria-label="How each Demon did">
      <div className="row">
        <h2 className="section-title grow" style={{ margin: 0 }}>
          How each Demon did
        </h2>
        <TeamLegend />
      </div>
      <ul className="bar-list">
        {stats.demons.map((d) => {
          const def = findCharacter(d.characterId);
          return (
            <li key={d.characterId} className="demon-row">
              {def && <CharacterToken character={def} size={36} tight />}
              <span className="grow" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span className="bar-line">
                  <span>{def?.name ?? d.characterId}</span>
                  <span className="bar-value">
                    Evil won {d.evilWins} of {d.games} · {percent(d.evilWins, d.games)}
                  </span>
                </span>
                <SplitBar good={d.games - d.evilWins} evil={d.evilWins} />
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Everything about one player, in a pop-up. */
function PlayerSheet({
  player,
  person,
  onClose,
}: {
  player: PlayerStats;
  person: (player: PlayerStats) => Person;
  onClose: () => void;
}) {
  const { name, photo } = person(player);
  const share = (n: number) => `${n} · ${percent(n, player.games)}`;
  const { streak } = player;

  return (
    <Sheet label={`${name}'s stats`} onClose={onClose}>
      <div className="row">
        <Avatar name={name} {...(photo && { photo })} size={56} />
        <div className="grow">
          <h2>{name}</h2>
          <p className="muted" style={{ margin: 0 }}>
            {player.games} {player.games === 1 ? 'game' : 'games'} · won {player.wins} (
            {percent(player.wins, player.games)})
          </p>
        </div>
      </div>
      <div className="mini-tiles">
        <MiniTile label="Won as good" value={`${player.good.wins} of ${player.good.games}`} />
        <MiniTile label="Won as evil" value={`${player.evil.wins} of ${player.evil.games}`} />
        <MiniTile label="Killed first" value={share(player.killedFirst)} />
        <MiniTile label="Executed first" value={share(player.executedFirst)} />
        <MiniTile label="Made the final 3" value={share(player.finalThree)} />
        <MiniTile label="Alive at the end" value={share(player.aliveAtEnd)} />
        <MiniTile label="Was the Demon" value={share(player.demon)} />
        <MiniTile label="Best win streak" value={String(player.bestStreak)} />
        <MiniTile label="MVP awards" value={String(player.mvps)} />
      </div>
      {streak.length > 0 && (
        <p style={{ margin: 0 }}>
          {streak.won ? 'Won' : 'Lost'}{' '}
          {streak.length === 1 ? 'their last game.' : `their last ${streak.length} games in a row.`}
        </p>
      )}
      <div className="results-strip" role="img" aria-label={resultsLabel(player)}>
        <span className="results-night">
          {player.results.map((r) => (
            <span
              key={r.gameId}
              className={`result-square small ${r.alignment ?? 'unknown'}${r.won ? '' : ' lost'}`}
            />
          ))}
        </span>
      </div>
      <p className="muted stats-note">
        Their games, oldest first: <Swatch tone="good" />
        good, <Swatch tone="evil" />
        evil. Filled if they won, hollow if they lost.
      </p>
      <h3 className="section-title" style={{ margin: 0 }}>
        Characters dealt
      </h3>
      <div className="dealt-list">
        {player.characters.map(({ characterId, count }) => {
          const def = findCharacter(characterId);
          if (!def) return null;
          return (
            <span key={characterId} className="dealt">
              <CharacterToken character={def} size={36} tight />
              <span>
                {def.name}
                {count > 1 && <span className="muted"> ×{count}</span>}
              </span>
            </span>
          );
        })}
      </div>
      <button onClick={onClose}>Close</button>
    </Sheet>
  );
}

function resultsLabel(player: PlayerStats): string {
  return player.results
    .map((r) => `${r.won ? 'won' : 'lost'}${r.alignment ? ` as ${r.alignment}` : ''}`)
    .join(', ');
}

/** "Mia", "Mia & Jo", "Mia, Jo & Sam", "Mia, Jo & 3 others". */
function joinNames(names: readonly string[]): string {
  if (names.length <= 2) return names.join(' & ');
  if (names.length === 3) return `${names[0]}, ${names[1]} & ${names[2]}`;
  return `${names[0]}, ${names[1]} & ${names.length - 2} others`;
}

/** "Sat 26 Oct" (with the year, if it isn't this year). */
function dateLabel(ms: number): string {
  const date = new Date(ms);
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(date.getFullYear() !== new Date().getFullYear() && { year: 'numeric' }),
  });
}
