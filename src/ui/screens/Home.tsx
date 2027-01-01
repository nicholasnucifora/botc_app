import { useRedesign } from '../redesign';
import { HomeTitle, NextGame, ScriptList, SessionCard, type Guest } from '../components/HomeLayout';
import { Icon } from '../components/LineIcon';
import { sheetSizes } from '../../engine/setup/sheets';
import { DesignSwitch } from '../components/DesignSwitch';
import { useEffect, useMemo, useRef, useState } from 'react';
import { liveQuery } from 'dexie';
import { checkForChanges, checkNewGame, useBackgroundSync } from '../../app/backgroundSync';
import { useFriends } from '../../app/friends';
import {
  finishedGame,
  formatDuration,
  formatTimeOfDay,
  gameDuration,
  gameStart,
  lastPlayedAt,
} from '../../app/gameLog';
import { deleteSavedGame, useGameStore } from '../../app/gameStore';
import { currentHostId, LOCAL_HOST, viewingOnly } from '../../app/hostSession';
import { currentHost, leaveHost, logOut, reenterHost } from '../../app/hosts';
import { bagMakers, bagsReady, usePreparedBags } from '../../app/preparedBags';
import { newId } from '../../app/ids';
import { UPDATE_TO_OPEN } from './game/NotOpened';
import { useNavigation } from '../../app/navigation';
import { listGames, store, type GameListing } from '../../app/persistence/db';
import type { SavedGame } from '../../app/persistence/saveFormat';
import {
  gameStorytellerNames,
  playingTonight,
  storytellerEvents,
  useStoryteller,
} from '../../app/storyteller';
import { backupMessage } from '../../app/sync';
import { getCharacter } from '../../data/characters';
import type { Team } from '../../data/schema';
import { SCRIPT_LISTINGS, scriptName } from '../../data/scripts';
import { playableSheet, useScriptLibrary } from '../../app/scriptLibrary';
import { customScriptSchema } from '../../data/scripts/custom';
import { seatEventsFor, type RememberedSeating } from '../../engine/setup/randomDeal';
import type { PlayedGame } from '../../engine/history/stats';
import type { GameState } from '../../engine/model/state';
import { replay } from '../../engine/reducer';
import { CheckForUpdates, HomeTools, PreviewLink } from '../components/UpdateBanner';
import { CharacterToken } from '../components/CharacterToken';
import { DeleteGameSheet } from '../components/DeleteGameSheet';
import { HoldButton } from '../components/HoldButton';
import { Sheet } from '../components/Sheet';
import { KeepAwakeSheet } from '../components/KeepAwake';
import { StorytellerSheet } from '../components/StorytellerChoices';
import { isTraveller, seatedPlayers } from '../../engine/selectors/players';
import { SplitBar } from './StatsParts';
import { CharacterDetails } from './GuideScreen';
import { MovedSheet } from './move/MovedSheet';
import { MoveGameSheet } from './move/MoveGameSheet';
import { needsKeepAwakeTip, thisPhone } from '../../app/keepAwake';
import { useSettings } from '../../app/settings';

/** Looking at a host without its password: fixed until the app reloads. */
const VIEWING = viewingOnly();

function guest(id: string, name: string, photo?: string): Guest {
  return {
    id,
    name,
    face: photo ? (
      <img className="face" src={photo} alt="" draggable={false} />
    ) : (
      <span className="face" aria-hidden="true">
        {name.charAt(0).toUpperCase()}
      </span>
    ),
  };
}
const toggleId = (ids: string[], id: string) =>
  ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id];

export function Home() {
  const redesigned = useRedesign();
  const [opened, inspect] = useState<string[]>([]);
  const [abilities, expand] = useState<string[]>([]);
  const [reading, read] = useState<{ scriptId: string; characterId: string } | null>(null);
  const [busyMessage, explain] = useState(false);
  const screen = redesigned ? 'screen redesigned design-home' : 'screen home-screen';
  const navigate = useNavigation((s) => s.navigate);
  const library = useScriptLibrary(true);
  const available = useMemo(() => new Set(library?.filter(playableSheet)), [library]);
  const [archived, showArchived] = useState(false);
  const create = useGameStore((s) => s.create);
  const friends = useFriends((s) => s.friends);
  const storyteller = useStoryteller();
  const tonight = playingTonight(friends ?? [], storyteller?.id).length;
  /** A game about to start, once they've said who's storytelling. */
  const [askingFor, setAskingFor] = useState<string | null>(null);
  /** A game about to start, once they've seen the tip about keeping the phone awake. */
  const [tip, setTip] = useState<{ scriptId: string; storytellerId: string } | null>(null);
  const keepAwakeDone = useSettings((s) => s.keepAwakeDone);
  const markKeepAwakeDone = useSettings((s) => s.markKeepAwakeDone);
  const { games, remoteGames, loaded, remove } = useSavedGames();
  const [query, search] = useState<string | null>(null);
  const [starting, busy] = useState(false);
  const [issue, report] = useState('');
  const blocked = games.some((g) => !g.state?.result);
  const locked = !loaded || starting || blocked;
  // If another phone starts during a prompt, discard that pending choice
  // so it won't pop back up when the other game finishes.
  if (blocked && (askingFor || tip)) {
    setAskingFor(null);
    setTip(null);
  }
  if (busyMessage && !blocked) explain(false);
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    checkForChanges();
    return () => {
      here.current = false;
    };
  }, []);
  const libraryRows = useMemo(
    () =>
      [
        ...SCRIPT_LISTINGS,
        ...(library ?? [])
          .filter((s) => !s.archived)
          .map((s) => ({ id: s.id, name: s.name, script: available.has(s) ? s : undefined })),
      ].map((row) => ({
        ...row,
        sizes: redesigned && row.script && !VIEWING ? sheetSizes(row.script) : [],
      })),
    [available, library, redesigned],
  );
  const scripts = libraryRows.filter((s) =>
    s.name.toLowerCase().includes(query?.trim().toLowerCase() ?? ''),
  );
  const { bags, load: loadBags, settle } = usePreparedBags();
  useEffect(() => {
    if (!VIEWING && bags === null) void loadBags();
  }, [bags, loadBags]);
  // Prepared bags used in a game that's now over are used up (and freed if not used after all).
  // Only for games run on this phone: the one running a game knows how it stands.
  useEffect(() => {
    if (VIEWING || !loaded || bags === null) return;
    settle(
      games
        .filter((g) => !remoteGames.has(g.listing.id))
        .map((g) => ({ id: g.listing.id, state: g.state })),
    );
  }, [loaded, games, remoteGames, bags, settle]);

  /**
   * A new game seats everyone playing tonight as they sat in the last game tonight (or at
   * random); next, the Storyteller picks the bag.
   */
  const createGame = async (scriptId: string, storytellerId: string) => {
    if (locked) return;
    const people = playingTonight(friends ?? [], storytellerId).map((f) => ({
      name: f.name,
      rosterId: f.id,
    }));
    const custom = library?.find((s) => s.id === scriptId);
    if (scriptId.startsWith('custom-') && (!custom || !available.has(custom))) return;
    busy(true);
    report('');
    try {
      const gameId = await create(
        custom ? customScriptSchema.parse(custom) : scriptId,
        [
          ...storytellerEvents(
            null,
            friends?.find((f) => f.id === storytellerId),
          ),
          ...seatEventsFor(people, newId, Math.random, lastSeating(games)),
          // An empty bag, so the Characters step asks for the right number from the start.
          { type: 'BagChosen', characterIds: [], drunkBelieves: null },
        ],
        checkNewGame,
      );
      if (!here.current) return;
      if (!gameId) {
        checkForChanges();
        return;
      }
      navigate({ name: 'setup', gameId, step: 'bag' });
    } catch {
      report('Couldn’t start a game on this device. Check the saved games and try again.');
    } finally {
      busy(false);
    }
  };
  /** Before a Storyteller's first game, a tip about keeping the phone awake (until they've done it). */
  const start = (scriptId: string, storytellerId: string) => {
    if (locked) return;
    if (needsKeepAwakeTip(games, storytellerId, keepAwakeDone)) setTip({ scriptId, storytellerId });
    else void createGame(scriptId, storytellerId);
  };

  function requestHost(scriptId: string) {
    if (blocked) {
      explain(true);
      return;
    }
    if (locked || !friends) return;
    if (storyteller) start(scriptId, storyteller.id);
    else setAskingFor(scriptId);
  }
  // Guests have the public roster and finished games only.
  if (VIEWING) {
    return (
      <main className={redesigned ? screen : 'screen'}>
        <HostHeader />
        <div
          className={redesigned ? 'home-layout' : 'home-pass'}
          data-design={redesigned ? 'Rose' : undefined}
        >
          <div className={redesigned ? 'columns spotlight' : 'home-pass'}>
            <TonightSummary viewing />
            {redesigned && loaded && <GuestStats games={games} />}
          </div>
        </div>
        <PastGames games={games} />
        {!redesigned && loaded && !games.some((g) => g.state?.result) && (
          <p className="muted" style={{ margin: 0 }}>
            No finished games to show yet.
          </p>
        )}
        <HomeLinks />
      </main>
    );
  }

  const archivedSheets = library?.filter((s) => s.archived) ?? [];
  const archiveToggle = archivedSheets.length > 0 && (
    <button
      className={redesigned ? undefined : 'link-button'}
      aria-expanded={archived}
      onClick={() => showArchived(!archived)}
    >
      {redesigned && <Icon name="archive" size={17} />}
      {archived ? 'Hide archived scripts' : 'Archived scripts'}
    </button>
  );
  const scriptTools = (
    <>
      <div className={redesigned ? 'library-actions' : 'script-actions'}>
        <button onClick={() => navigate({ name: 'scriptBuilder' })}>
          {redesigned ? <Icon name="plus" size={17} /> : '+ '}Create script
        </button>
        <button onClick={() => navigate({ name: 'scriptBuilder', importing: true })}>
          {redesigned && <Icon name="import" size={17} />}
          Import script
        </button>
        {redesigned && archiveToggle}
      </div>
      {!redesigned && archiveToggle}
      {archived &&
        archivedSheets.map((sheet) => (
          <button
            key={sheet.id}
            className={redesigned ? 'archived-sheet' : 'list-button'}
            onClick={() => navigate({ name: 'script', scriptId: sheet.id })}
          >
            {sheet.name} {redesigned ? <Icon name="next" size={16} /> : '›'}
          </button>
        ))}
    </>
  );
  return (
    <main className={screen}>
      <HostHeader />
      <div
        className={redesigned ? 'home-layout' : 'home-pass'}
        data-design={redesigned ? 'Rose' : undefined}
      >
        <div className={redesigned ? 'columns spotlight' : 'home-pass'}>
          {redesigned &&
            !starting &&
            !blocked &&
            (loaded ? (
              <SessionCard
                count={tonight}
                canHost={libraryRows.some((row) => row.sizes.includes(tonight))}
              />
            ) : (
              <p role="status">Checking for games…</p>
            ))}
          {!starting && (
            <GamesInProgress games={games} remoteGames={remoteGames} onDelete={remove} />
          )}
          {starting && <p role="status">Starting game…</p>}
          <TonightSummary />
        </div>
        {issue && !blocked && (
          <p role="alert" className="notice warning">
            {issue}
          </p>
        )}

        {redesigned ? (
          <ScriptList
            {...{ opened, abilities, query, search }}
            count={tonight}
            busy={blocked}
            start={({ id }) => requestHost(id)}
            read={(scriptId, characterId) => read({ scriptId, characterId })}
            inspect={(id) => inspect((prev) => toggleId(prev, id))}
            expand={(id) => expand((prev) => toggleId(prev, id))}
            rows={scripts.map(({ id, name, script, sizes }) => {
              const makers = bagMakers(bags, id).get(tonight);
              const ready = Array.from(makers ?? [], ([maker, total]) => {
                const person = friends?.find((f) => f.id === maker);
                return { ...guest(maker, person?.name ?? 'Unknown', person?.photo), total };
              });
              return {
                id,
                name,
                script,
                sizes,
                ready,
                disabled: starting || !loaded || friends === null,
                prepare: () => navigate({ name: 'bags', scriptId: id }),
                details: () => navigate({ name: 'script', scriptId: id }),
              };
            })}
          />
        ) : (
          <section>
            <div className="row">
              <h2 className="section-title grow">Scripts</h2>
              <button
                className="link-button"
                aria-expanded={query !== null}
                onClick={() => search(query === null ? '' : null)}
              >
                {query === null ? 'Search' : 'Close search'}
              </button>
            </div>
            {query !== null && (
              <input
                type="search"
                autoFocus
                aria-label="Find a script"
                placeholder="Find a script"
                value={query}
                onChange={(e) => search(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') search(null);
                }}
              />
            )}
            {blocked && !starting && (
              <p className="muted">
                Finish or delete all games in progress here before hosting another. You can still
                prepare bags.
              </p>
            )}
            {!scripts.length && <p className="muted">No matching scripts.</p>}
            <ul className="list">
              {scripts.map((listing) =>
                !listing.script ? (
                  <li key={listing.id}>
                    <button
                      className="list-button"
                      onClick={() => navigate({ name: 'script', scriptId: listing.id })}
                    >
                      <span className="action-text">
                        {listing.name}
                        <span className="action-hint unavailable">Unplayable · Review sheet</span>
                      </span>
                      <span aria-hidden="true">›</span>
                    </button>
                  </li>
                ) : (
                  <li key={listing.id}>
                    <div className="script-card">
                      <button
                        className={locked ? 'list-button' : 'list-button primary'}
                        aria-label={'Host game · ' + listing.name}
                        disabled={locked || friends === null}
                        onClick={() => requestHost(listing.id)}
                      >
                        <span className="edition-title">
                          {listing.script && (
                            <span aria-hidden="true">
                              <CharacterToken
                                size={46}
                                tight
                                character={getCharacter(
                                  listing.script.characterIds.find(
                                    (id) => getCharacter(id).team === 'demon',
                                  )!,
                                )}
                              />
                            </span>
                          )}
                          {listing.name}
                        </span>
                        <span>
                          {locked ? (
                            'Host game'
                          ) : (
                            <>
                              Host · {tonight} seat{tonight === 1 ? '' : 's'} ›
                            </>
                          )}
                        </span>
                      </button>
                      <div className="row">
                        <button
                          className="chip grow"
                          onClick={() => navigate({ name: 'script', scriptId: listing.id })}
                          aria-label={`${listing.name} characters`}
                        >
                          {listing.id.startsWith('custom-') ? 'Player sheet' : 'Characters'}
                        </button>
                        <button
                          className="chip grow"
                          onClick={() => navigate({ name: 'bags', scriptId: listing.id })}
                          aria-label={`${listing.name} prepared bags`}
                        >
                          {bagsReady(bags, listing.id) > 0
                            ? `Prepared bags (${bagsReady(bags, listing.id)})`
                            : 'Prepared bags'}
                        </button>
                      </div>
                    </div>
                  </li>
                ),
              )}
            </ul>
            {scriptTools}
          </section>
        )}
      </div>
      {redesigned && <section className="library-tools">{scriptTools}</section>}
      {redesigned && reading && <HomeCharacter {...reading} dismiss={() => read(null)} />}
      {busyMessage && blocked && (
        <Sheet label="Game in progress" onClose={() => explain(false)}>
          <h2>Game in progress</h2>
          <p>
            Finish or cancel the current game here before hosting another. You can still prepare
            bags.
          </p>
          <button className="primary" onClick={() => explain(false)}>
            Got it
          </button>
        </Sheet>
      )}
      <PastGames games={games} onDelete={remove} />
      <MovedSheet />

      <HomeLinks />

      {tip && !locked && (
        <KeepAwakeSheet
          name={friends?.find((f) => f.id === tip.storytellerId)?.name ?? 'Storyteller'}
          phone={thisPhone()}
          onDone={(didIt) => {
            if (didIt) markKeepAwakeDone(tip.storytellerId);
            setTip(null);
            void createGame(tip.scriptId, tip.storytellerId);
          }}
          onMore={() => {
            setTip(null);
            navigate({ name: 'guide', open: 'app' });
          }}
          onCancel={() => setTip(null)}
        />
      )}
      {askingFor && !locked && (
        <StorytellerSheet
          onChosen={(id) => {
            setAskingFor(null);
            if (id) start(askingFor, id);
          }}
          onClose={() => setAskingFor(null)}
        />
      )}
    </main>
  );
}

/** Whose games these are, whether they're backed up, and switching to another host. */
function HostHeader() {
  // Fixed until the app reloads, so switching host doesn't flash anything on its way out.
  const redesigned = useRedesign();
  const [host] = useState(currentHost);
  const [onThisPhoneOnly] = useState(() => currentHostId() === LOCAL_HOST);
  const backup = useBackgroundSync();

  const switchHost = (
    <div className="host-actions">
      <button className="chip" onClick={leaveHost}>
        Switch
      </button>
      {!VIEWING && host?.key && (
        <button className="quiet-link" onClick={logOut}>
          Log out
        </button>
      )}
    </div>
  );
  const toolbar = redesigned ? (
    <header className="home-layout home-heading">
      <HomeTitle
        location={host?.name ?? (onThisPhoneOnly ? 'This device only' : 'Switch location')}
        controls={{ design: <DesignSwitch />, switchLocation: leaveHost }}
      />
    </header>
  ) : (
    <>
      <header className="screen-header">
        <img src={`${import.meta.env.BASE_URL}ruby.svg`} alt="" width={48} height={48} />
        <div className="grow home-title">
          <h1>The Grim Hour</h1>
          <p className="muted" style={{ margin: 0 }}>
            {host?.name ?? (onThisPhoneOnly ? 'This device only' : '')}
          </p>
        </div>
        <DesignSwitch />
        {switchHost}
      </header>
      <HomeTools />
    </>
  );
  if (VIEWING) {
    return (
      <>
        {toolbar}
        <p className="muted host-status">
          {backup.state === 'offline' || backup.state === 'error'
            ? "Can't check for new games right now."
            : backup.state === 'syncing' && backup.lastSyncedAt === null
              ? 'Checking for games…'
              : '✓ Games up to date'}
        </p>
      </>
    );
  }

  return (
    <>
      {toolbar}
      {onThisPhoneOnly ? (
        <p className={redesigned ? 'muted host-status' : 'notice warning'}>
          Games here stay on this device and aren't backed up.
        </p>
      ) : backup.state === 'locked' || !host ? (
        <div
          className="notice warning"
          style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
        >
          <span>This host's password has changed, so nothing's being backed up from here.</span>
          <button onClick={reenterHost}>Enter the new password</button>
        </div>
      ) : (
        <p
          className={
            redesigned && (backup.state === 'error' || backup.state === 'offline')
              ? 'notice warning'
              : 'muted host-status'
          }
        >
          {backupMessage(backup)}
        </p>
      )}
    </>
  );
}

/**
 * Who's storytelling and who's coming, with a link to the full Players page. Just looking, there's
 * no Storyteller to show (that's in the host's settings), but who's coming can still be changed.
 */
function TonightSummary({ viewing = false }: { viewing?: boolean }) {
  const navigate = useNavigation((s) => s.navigate);
  const redesigned = useRedesign();
  const { friends, load } = useFriends();
  const storyteller = useStoryteller();
  useEffect(() => {
    if (friends === null) void load();
  }, [friends, load]);
  if (friends === null) return null;
  // Just looking, there's no Storyteller to leave out (that's in the host's settings).
  const tonight = playingTonight(friends, viewing ? null : storyteller?.id);
  if (redesigned)
    return (
      <NextGame
        coming={tonight.map((f) => guest(f.id, f.name, f.photo))}
        storyteller={
          !viewing && storyteller
            ? guest(storyteller.id, storyteller.name, storyteller.photo)
            : null
        }
        viewing={viewing}
        edit={() => navigate({ name: 'players' })}
        empty={
          friends.length
            ? 'Nobody yet. Tap to mark who’s coming.'
            : viewing
              ? 'No players have been added yet.'
              : 'Add the people you play with.'
        }
      />
    );

  return (
    <section>
      <h2 className="section-title">Coming ({tonight.length})</h2>
      <button
        className="list-button"
        onClick={() => navigate({ name: 'players' })}
        style={{ textAlign: 'left' }}
      >
        <span className="action-text">
          <span className={tonight.length ? '' : 'muted'}>
            {tonight.length
              ? tonight.map((f) => f.name).join(', ')
              : friends.length
                ? "Nobody yet. Tap to mark who's coming."
                : 'Add the people you play with.'}
          </span>
          {!viewing && (
            <span className="action-hint" style={{ marginTop: 4 }}>
              {storyteller ? (
                <>
                  Storyteller: <strong style={{ color: 'var(--text)' }}>{storyteller.name}</strong>
                </>
              ) : (
                <>
                  Storyteller: <strong style={{ color: 'var(--text)' }}>Unknown</strong>, someone
                  needs to sign up
                </>
              )}
            </span>
          )}
        </span>
        <span aria-hidden="true">›</span>
      </button>
    </section>
  );
}

/** A saved game, replayed once for its summary. */
interface Saved {
  listing: GameListing;
  state: GameState | null;
}

function GuestStats({ games }: { games: Saved[] }) {
  const navigate = useNavigation((s) => s.navigate);
  const good = games.filter((g) => g.state?.result?.winner === 'good').length;
  const evil = games.filter((g) => g.state?.result?.winner === 'evil').length;
  return (
    <button
      className="guest-stats"
      aria-labelledby="guest-stats-title"
      aria-describedby="guest-stats-summary"
      onClick={() => navigate({ name: 'stats' })}
    >
      <span className="stats-title" id="guest-stats-title">
        <Icon name="stats" size={23} /> Stats <Icon name="arrow" />
      </span>
      {good + evil > 0 ? (
        <>
          <span className="stats-wins" id="guest-stats-summary">
            <span>
              Good wins <b>{good}</b>
            </span>
            <span>
              <b>{evil}</b> Evil wins
            </span>
          </span>
          <SplitBar good={good} evil={evil} />
        </>
      ) : (
        <span className="muted" id="guest-stats-summary">
          Stats appear after the first game ends.
        </span>
      )}
    </button>
  );
}

/** Every saved game, replayed once for its summary. */
/** How long ago a game can be and still count as "tonight" for remembering seats. */
const SAME_SESSION_MS = 12 * 60 * 60 * 1000;

/** The seating of the most recent game tonight, to sit everyone the same way again. */
function lastSeating(games: readonly Saved[]): RememberedSeating | null {
  let state: GameState | null = null;
  let latest = Date.now() - SAME_SESSION_MS;
  for (const game of games) {
    if (!game.state?.seats.length || !game.listing.game) continue;
    const playedAt = lastPlayedAt(game.listing.game);
    if (playedAt > latest) {
      state = game.state;
      latest = playedAt;
    }
  }
  if (!state) return null;
  return {
    rosterIds: state.seats.map((id) => (id ? (state.players[id]?.rosterId ?? null) : null)),
    storytellerSlot: state.storytellerSlot,
  };
}

function useSavedGames() {
  const [snapshot, setSnapshot] = useState<{ games: Saved[]; remoteGames: Set<string> } | null>(
    null,
  );
  useEffect(() => {
    const watch = liveQuery(async () => {
      const [list, remoteGames] = await Promise.all([listGames(), store.remoteGameIds()]);
      return { games: list.map((listing) => ({ listing, state: replayed(listing) })), remoteGames };
    }).subscribe(setSnapshot);
    return () => watch.unsubscribe();
  }, []);
  return {
    games: snapshot?.games ?? [],
    remoteGames: snapshot?.remoteGames ?? new Set<string>(),
    loaded: !!snapshot,
    remove: deleteSavedGame,
  };
}

function GamesInProgress({
  games,
  remoteGames,
  onDelete,
}: {
  games: Saved[];
  remoteGames: ReadonlySet<string>;
  onDelete: (id: string) => Promise<void>;
}) {
  const navigate = useNavigation((s) => s.navigate);
  const redesigned = useRedesign();
  const open = useGameStore((s) => s.open);
  /** A game from another device, about to be opened here. */
  const [takingOver, setTakingOver] = useState<string | null>(null);
  const takingOverGame = games.find((g) => g.listing.id === takingOver)?.state;
  const takingOverFrom = gameStorytellerNames(takingOverGame);
  const current = games.filter((g) => !g.state?.result);
  if (current.length === 0) return null;

  const resume = async (id: string) => {
    if ((await open(id)) !== 'opened') return;
    const phase = useGameStore.getState().state?.phase;
    navigate(
      phase?.kind === 'setup'
        ? { name: 'setup', gameId: id, step: 'grimoire' }
        : { name: 'game', gameId: id },
    );
  };

  return (
    <section className={redesigned ? 'game-stack' : undefined} aria-label="Games in progress">
      {!redesigned && <h2 className="section-title">Games in progress</h2>}
      <ul className={redesigned ? 'current-games' : 'list'}>
        {current.map((g) => (
          <GameRow
            key={g.listing.id}
            saved={g}
            elsewhere={remoteGames.has(g.listing.id)}
            onResume={() =>
              remoteGames.has(g.listing.id)
                ? setTakingOver(g.listing.id)
                : void resume(g.listing.id)
            }
            onDelete={() => void onDelete(g.listing.id)}
          />
        ))}
      </ul>
      {takingOver && (
        <Sheet label="Open this game here?" onClose={() => setTakingOver(null)}>
          <h2>Open this game here?</h2>
          <p style={{ margin: 0 }}>
            {takingOverFrom
              ? `${takingOverFrom} ${takingOverGame?.knaves ? 'are' : 'is'} hosting it on another device.`
              : "It's being run on another device."}{' '}
            Opening it here shows every player's character, so only do this if you're taking over as
            Storyteller.
          </p>
          <p className="muted" style={{ margin: 0 }}>
            Don't carry on with both: only one device's moves would be kept.
          </p>
          <button className="primary" onClick={() => setTakingOver(null)}>
            Not now
          </button>
          <button onClick={() => void resume(takingOver)}>Open it here</button>
        </Sheet>
      )}
    </section>
  );
}

/** A finished game, numbered within the day it finished on (Game 1 is that day's first). */
interface PastGame {
  saved: Saved;
  endedAt: Date;
  number: number;
}

/**
 * Finished games, tucked away: tap to see the days played, tap a day to see its games (latest
 * first), tap a game to review it. Each can be deleted, which takes some doing (see
 * DeleteGameSheet), or moved, if it was started with the wrong host (see MoveGameSheet).
 */
function PastGames({
  games,
  onDelete,
}: {
  games: Saved[];
  /** Left out when just looking: then nothing can be deleted, or moved. */
  onDelete?: (id: string) => Promise<void>;
}) {
  const navigate = useNavigation((s) => s.navigate);
  const redesigned = useRedesign();
  const [open, setOpen] = useState(false);
  const [openDay, setOpenDay] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<PlayedGame | null>(null);
  const [moving, setMoving] = useState<PlayedGame | null>(null);
  const days = pastGamesByDay(games);
  if (days.length === 0) return null;
  const total = days.reduce((n, d) => n + d.games.length, 0);

  return (
    <section
      className={redesigned ? 'home-history' : undefined}
      style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
    >
      {redesigned ? (
        <div className="history-heading">
          <button aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            Previous games ({total})
            <Icon name="down" size={16} />
          </button>
          {!VIEWING && (
            <button onClick={() => navigate({ name: 'stats' })}>
              <Icon name="stats" size={18} /> Stats
              <Icon name="next" size={15} />
            </button>
          )}
        </div>
      ) : (
        <>
          <button className="list-button" onClick={() => navigate({ name: 'stats' })}>
            <span className="action-text">
              Stats
              <span className="action-hint">Who wins, who dies first, records</span>
            </span>
            <span aria-hidden="true">›</span>
          </button>
          <button className="list-button" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
            <span>Previous games ({total})</span>
            <span className="muted">{open ? 'Hide' : 'Show'}</span>
          </button>
        </>
      )}
      {open &&
        days.map((day) => (
          <div key={day.key} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <button
              className="list-button card"
              onClick={() => setOpenDay(openDay === day.key ? null : day.key)}
              aria-expanded={openDay === day.key}
            >
              <span>{day.label}</span>
              <span className="muted">
                {day.games.length} {day.games.length === 1 ? 'game' : 'games'}{' '}
                {openDay === day.key ? '▾' : '›'}
              </span>
            </button>
            {openDay === day.key &&
              [...day.games].reverse().map((g) => (
                <div key={g.saved.listing.id} className="past-game-row">
                  <button
                    className="list-button past-game"
                    onClick={() => navigate({ name: 'recap', gameId: g.saved.listing.id })}
                  >
                    <span className="row" style={{ width: '100%' }}>
                      <span className="grow">
                        <strong>Game {g.number}</strong>
                        {g.saved.listing.game && (
                          <WhenPlayed game={g.saved.listing.game} ended={g.endedAt.getTime()} />
                        )}
                      </span>
                      <span
                        className={
                          g.saved.state!.result!.winner === 'good' ? 'good-text' : 'evil-text'
                        }
                      >
                        {g.saved.state!.result!.winner === 'good' ? 'Good' : 'Evil'} won ›
                      </span>
                    </span>
                    <TokenStrip state={g.saved.state!} />
                  </button>
                  {onDelete && (
                    <div className="past-game-actions">
                      <button
                        className="danger-text past-game-delete"
                        aria-label={`Delete game ${g.number}`}
                        onClick={() => setDeleting(finishedGame(g.saved.listing.game!))}
                      >
                        Delete
                      </button>
                      {/* Small on purpose: only for a game started with the wrong host. */}
                      <button
                        className="quiet-link"
                        aria-label={`Move game ${g.number} to another host`}
                        onClick={() => setMoving(finishedGame(g.saved.listing.game!))}
                      >
                        Move
                      </button>
                    </div>
                  )}
                </div>
              ))}
          </div>
        ))}
      {deleting && onDelete && (
        <DeleteGameSheet
          game={deleting}
          onClose={() => setDeleting(null)}
          onDelete={() => {
            setDeleting(null);
            void onDelete(deleting.id);
          }}
        />
      )}
      {moving && <MoveGameSheet game={moving} onClose={() => setMoving(null)} />}
    </section>
  );
}

/** How long a game took, and the time of day it started. */
function WhenPlayed({ game, ended }: { game: SavedGame; ended: number }) {
  const start = gameStart(game);
  if (start === null) return null;
  return (
    <span className="past-game-time">
      {formatDuration(gameDuration(game, ended)!)} · started {formatTimeOfDay(start)}
    </span>
  );
}

/** Finished games grouped by the day they ended, newest day first. */
function pastGamesByDay(games: Saved[]): Array<{ key: string; label: string; games: PastGame[] }> {
  const finished = games
    .filter((g) => g.state?.result)
    .map((saved) => {
      return { saved, endedAt: new Date(lastPlayedAt(saved.listing.game!)) };
    })
    .sort((a, b) => a.endedAt.getTime() - b.endedAt.getTime());
  const days = new Map<string, { key: string; label: string; games: PastGame[] }>();
  for (const g of finished) {
    const d = g.endedAt;
    const key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    const day = days.get(key) ?? {
      key,
      label: d.toLocaleDateString(undefined, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
      games: [],
    };
    day.games.push({ ...g, number: day.games.length + 1 });
    days.set(key, day);
  }
  return [...days.values()].reverse();
}

const TEAM_ORDER: readonly Team[] = ['demon', 'minion', 'outsider', 'townsfolk'];

/**
 * The characters a game started with, as tiny tokens: Demon, Minions, Outsiders, Townsfolk.
 * Travellers are left out. The count is in brackets, for big games.
 */
function TokenStrip({ state }: { state: GameState }) {
  const ids = state.bag?.characterIds ?? seatedPlayers(state).flatMap((p) => p.characterId ?? []);
  const defs = ids
    .map(getCharacter)
    .filter((d) => TEAM_ORDER.includes(d.team))
    .sort((a, b) => TEAM_ORDER.indexOf(a.team) - TEAM_ORDER.indexOf(b.team));
  return (
    <span className="token-strip" aria-label={defs.map((d) => d.name).join(', ')}>
      {defs.map((d) => (
        <CharacterToken key={d.id} character={d} size={30} tight />
      ))}
      <span className="muted token-count">({defs.length})</span>
    </span>
  );
}

function GameRow({
  saved,
  elsewhere,
  onResume,
  onDelete,
}: {
  saved: Saved;
  /** Being run on another device. */
  elsewhere: boolean;
  onResume: () => void;
  onDelete: () => void;
}) {
  const redesigned = useRedesign();
  const [confirming, setConfirming] = useState<'ask' | 'hold' | null>(null);
  const cancel = saved.state?.phase.kind === 'setup' ? 'Cancel setup' : 'End game';
  const { listing } = saved;
  const host = gameStorytellerNames(saved.state);
  const verb = saved.state?.knaves ? 'are' : 'is';
  if (!listing.game) {
    // Almost always saved by a newer version on another phone. Deleting it here would delete it
    // for everyone using this host, so there's no Delete.
    return (
      <li className="card" style={{ padding: 12 }}>
        <div style={{ fontWeight: 600 }}>Saved by a newer version of the app</div>
        <div className="muted" style={{ fontSize: '0.85rem' }}>
          {UPDATE_TO_OPEN} · {new Date(listing.updatedAt).toLocaleString()}
        </div>
      </li>
    );
  }
  return (
    <li
      className={redesigned ? 'current-game' : 'card'}
      style={redesigned ? undefined : { padding: 12 }}
    >
      {redesigned && saved.state ? (
        <SessionCard
          count={seatedPlayers(saved.state).filter((p) => !isTraveller(p)).length}
          session={{
            name: scriptName(listing.game.scriptId, saved.state.customScript),
            setup: saved.state.phase.kind === 'setup',
            phase:
              saved.state.phase.kind === 'setup'
                ? 'Game setup'
                : phaseLabel(saved) +
                  (saved.state.phase.kind === 'day'
                    ? saved.state.nominationsOpen
                      ? ' · Nominations'
                      : ' · Discussion'
                    : ''),
            resume: onResume,
            end: () => setConfirming('ask'),
            details: describe(saved) + ' · ' + new Date(listing.updatedAt).toLocaleString(),
            note: elsewhere ? (
              <small className="elsewhere">
                {host ? host + ' ' + verb + ' hosting on another device' : 'On another device'}
              </small>
            ) : null,
          }}
        />
      ) : (
        <>
          <div className="row">
            <div className="grow">
              <div style={{ fontWeight: 600 }}>{describe(saved)}</div>
              <div className="muted" style={{ fontSize: '0.85rem' }}>
                {phaseLabel(saved)} · {new Date(listing.updatedAt).toLocaleString()}
                {elsewhere &&
                  (host
                    ? ` · ${host} ${verb} hosting it on another device`
                    : ' · on another device')}
              </div>
            </div>
            <button onClick={onResume}>Resume</button>
          </div>
          <button className="link-button danger-text" onClick={() => setConfirming('ask')}>
            {cancel}
          </button>
        </>
      )}
      {confirming && (
        <Sheet label={cancel} onClose={() => setConfirming(null)}>
          <h2>{cancel} without a result?</h2>
          <strong>{describe(saved)}</strong>
          {elsewhere && (
            <p className="notice warning">
              {host || 'Someone'} {verb} hosting this on another device. This will end it there too.
            </p>
          )}
          <p>
            This permanently deletes the unfinished game for everyone here. It won’t count in stats.
            To record a winner, keep it and finish the game in play.
          </p>
          <button className="primary" onClick={() => setConfirming(null)}>
            Keep this game
          </button>
          {confirming === 'ask' ? (
            <button className="danger-text" onClick={() => setConfirming('hold')}>
              Yes, delete it
            </button>
          ) : (
            <HoldButton
              className="danger"
              label="Hold to delete for good"
              duration={2000}
              onComplete={onDelete}
            />
          )}
        </Sheet>
      )}
    </li>
  );
}

function replayed(listing: GameListing): GameState | null {
  if (!listing.game) return null;
  try {
    return replay(listing.game.events.map((e) => e.event));
  } catch {
    return null;
  }
}

function phaseLabel({ state }: Saved): string {
  if (!state) return 'Unknown';
  const { phase, result } = state;
  if (result) return `${result.winner === 'good' ? 'Good' : 'Evil'} won`;
  return phase.kind === 'setup'
    ? 'Setup'
    : phase.kind === 'night'
      ? `Night ${phase.night}`
      : `Day ${phase.day}`;
}

function describe({ listing, state }: Saved): string {
  const scriptName =
    state?.customScript?.name ??
    SCRIPT_LISTINGS.find((s) => s.id === listing.game!.scriptId)?.name ??
    listing.game!.scriptId;
  if (!state) return `${scriptName} · damaged save`;
  const players = seatedPlayers(state);
  const names = players.slice(0, 3).map((p) => p.name);
  const counted = players.filter((p) => !isTraveller(p)).length;
  return `${scriptName} · ${counted} players${names.length ? ` · ${names.join(', ')}${players.length > 3 ? '…' : ''}` : ''}`;
}

/** Open the public ability first. The full guide can then show this sheet's jinxes. */
function HomeCharacter({
  characterId,
  scriptId,
  dismiss,
}: {
  characterId: string;
  scriptId: string;
  dismiss: () => void;
}) {
  const navigate = useNavigation((s) => s.navigate);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      closedby="any"
      className="home-character"
      aria-label={getCharacter(characterId).name}
      onClose={dismiss}
    >
      <button
        aria-label="Close"
        className="close-character"
        onClick={() => dialog.current?.close()}
      >
        <Icon name="close" />
      </button>
      <CharacterDetails
        id={characterId}
        onRead={() => {
          dialog.current?.close();
          navigate({ name: 'characterGuide', characterId, scriptId });
        }}
      />
    </dialog>
  );
}

function HomeLinks() {
  const navigate = useNavigation((s) => s.navigate);
  const redesigned = useRedesign();
  const about = () => navigate({ name: 'about' });
  const settings = () => navigate({ name: 'settings' });
  const guide = () => navigate({ name: 'guide' });
  if (redesigned)
    return (
      <footer className="home-footer">
        <nav className="home-links" aria-label="Resources">
          <button onClick={guide}>
            <Icon name="book" />
            Storyteller’s guide
          </button>
          {!VIEWING && (
            <button onClick={settings}>
              <Icon name="settings" />
              Settings
            </button>
          )}
          <PreviewLink />
          {VIEWING && (
            <button onClick={logOut}>
              <Icon name="logout" /> Log out
            </button>
          )}
        </nav>
        <CheckForUpdates />
      </footer>
    );
  return (
    <>
      <button className="list-button" onClick={guide}>
        <span className="action-text">
          Storyteller’s guide
          <span className="action-hint">
            New to it? Look anything up, tips, and making a good bag
          </span>
        </span>
        <span aria-hidden="true">›</span>
      </button>
      {VIEWING ? (
        <>
          <button onClick={about}>About</button>
          <button className="quiet-link" onClick={logOut}>
            Log out
          </button>
        </>
      ) : (
        <div className="row">
          <button className="grow" onClick={settings}>
            Settings
          </button>
          <button className="grow" onClick={about}>
            About
          </button>
        </div>
      )}
    </>
  );
}
