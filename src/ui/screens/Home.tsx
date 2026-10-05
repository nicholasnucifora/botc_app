import { useEffect, useState, type ReactNode } from 'react';
import { useFriends } from '../../app/friends';
import { useGameStore } from '../../app/gameStore';
import { newId } from '../../app/ids';
import { useNavigation } from '../../app/navigation';
import { deleteGame, listGames, type GameListing } from '../../app/persistence/db';
import { SCRIPT_LISTINGS } from '../../data/scripts';
import { seatEventsFor } from '../../engine/setup/randomDeal';
import type { GameState } from '../../engine/model/state';
import { replay } from '../../engine/reducer';
import { isTraveller, seatedPlayers } from '../../engine/selectors/players';

export function Home() {
  const navigate = useNavigation((s) => s.navigate);
  const create = useGameStore((s) => s.create);
  const friends = useFriends((s) => s.friends);
  const tonight = friends?.filter((f) => f.active).length ?? 0;

  /** A new game seats everyone playing tonight at random; next, the Storyteller picks the bag. */
  const start = (scriptId: string) => {
    const people = (friends ?? [])
      .filter((f) => f.active)
      .map((f) => ({ name: f.name, rosterId: f.id }));
    const gameId = create(scriptId, [
      ...seatEventsFor(people, newId),
      // An empty bag, so the Characters step asks for the right number from the start.
      { type: 'BagChosen', characterIds: [], drunkBelieves: null },
    ]);
    navigate({ name: 'setup', gameId, step: 'bag' });
  };

  return (
    <main className="screen">
      <header className="screen-header">
        <img src={`${import.meta.env.BASE_URL}logo.svg`} alt="" width={48} height={48} />
        <div>
          <h1>Storyteller</h1>
          <p className="muted" style={{ margin: 0 }}>
            Blood on the Clocktower companion
          </p>
        </div>
      </header>

      <SavedGames />

      <TonightSummary />

      <section>
        <h2 className="section-title">New game</h2>
        <ul className="list">
          {SCRIPT_LISTINGS.map((listing) => (
            <li key={listing.id}>
              {listing.status === 'ready' ? (
                <div className="row">
                  <button className="list-button grow primary" onClick={() => start(listing.id)}>
                    <span>{listing.name}</span>
                    <span>
                      {tonight} seat{tonight === 1 ? '' : 's'} ›
                    </span>
                  </button>
                  <button
                    onClick={() => navigate({ name: 'script', scriptId: listing.id })}
                    aria-label={`${listing.name} characters`}
                  >
                    Characters
                  </button>
                </div>
              ) : (
                <div className="list-button card muted">
                  <span>{listing.name}</span>
                  <span className="badge">Coming later</span>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>

      <div className="row">
        <button className="grow" onClick={() => navigate({ name: 'settings' })}>
          Settings
        </button>
        <button className="grow" onClick={() => navigate({ name: 'about' })}>
          About
        </button>
      </div>
    </main>
  );
}

/** Who's playing tonight, with a link to the full Players page. */
function TonightSummary() {
  const navigate = useNavigation((s) => s.navigate);
  const { friends, load } = useFriends();
  useEffect(() => {
    if (friends === null) void load();
  }, [friends, load]);
  if (friends === null) return null;
  const tonight = friends.filter((f) => f.active);

  return (
    <section>
      <h2 className="section-title">Playing tonight ({tonight.length})</h2>
      <button
        className="list-button"
        onClick={() => navigate({ name: 'players' })}
        style={{ textAlign: 'left' }}
      >
        <span className={tonight.length ? '' : 'muted'}>
          {tonight.length
            ? tonight.map((f) => f.name).join(', ')
            : friends.length
              ? 'Nobody yet. Choose who is playing.'
              : 'Add the people you play with.'}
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

function SavedGames() {
  const navigate = useNavigation((s) => s.navigate);
  const open = useGameStore((s) => s.open);
  const openGameId = useGameStore((s) => s.game?.id);
  const close = useGameStore((s) => s.close);
  const [games, setGames] = useState<Saved[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    void listGames().then((list) => {
      if (cancelled) return;
      setGames(list.map((listing) => ({ listing, state: replayed(listing) })));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!games || games.length === 0) return null;

  const resume = async (id: string) => {
    if (!(await open(id))) return;
    const phase = useGameStore.getState().state?.phase;
    navigate(
      phase?.kind === 'setup'
        ? { name: 'setup', gameId: id, step: 'grimoire' }
        : { name: 'game', gameId: id },
    );
  };

  const remove = async (id: string) => {
    await deleteGame(id);
    if (openGameId === id) close();
    setGames((list) => list?.filter((g) => g.listing.id !== id) ?? null);
  };

  const current = games.filter((g) => !g.state?.result);
  const past = games.filter((g) => g.state?.result);

  return (
    <>
      {current.length > 0 && (
        <section>
          <h2 className="section-title">Games in progress</h2>
          <ul className="list">
            {current.map((g) => (
              <GameRow
                key={g.listing.id}
                saved={g}
                action={
                  g.listing.game && (
                    <button onClick={() => void resume(g.listing.id)}>Continue</button>
                  )
                }
                onDelete={() => void remove(g.listing.id)}
              />
            ))}
          </ul>
        </section>
      )}
      {past.length > 0 && (
        <section>
          <h2 className="section-title">Past games</h2>
          <ul className="list">
            {past.map((g) => (
              <GameRow
                key={g.listing.id}
                saved={g}
                action={
                  <button onClick={() => navigate({ name: 'recap', gameId: g.listing.id })}>
                    Review
                  </button>
                }
                onDelete={() => void remove(g.listing.id)}
              />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function GameRow({
  saved,
  action,
  onDelete,
}: {
  saved: Saved;
  action: ReactNode;
  onDelete: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const { listing } = saved;
  return (
    <li className="card" style={{ padding: 12 }}>
      <div className="row">
        <div className="grow">
          <div style={{ fontWeight: 600 }}>{describe(saved)}</div>
          <div className="muted" style={{ fontSize: '0.85rem' }}>
            {phaseLabel(saved)} · {new Date(listing.updatedAt).toLocaleString()}
          </div>
        </div>
        {action}
      </div>
      {confirming ? (
        <div className="row" style={{ marginTop: 8 }}>
          <span className="grow danger-text">Delete this game for good?</span>
          <button onClick={() => setConfirming(false)}>Keep</button>
          <button className="danger-text" onClick={onDelete}>
            Delete
          </button>
        </div>
      ) : (
        <button
          className="danger-text"
          style={{ marginTop: 8, minHeight: 36, padding: '4px 10px', fontSize: '0.85rem' }}
          onClick={() => setConfirming(true)}
        >
          Delete
        </button>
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
  if (!listing.game) return `Unreadable saved game (${listing.error ?? 'unknown error'})`;
  const scriptName =
    SCRIPT_LISTINGS.find((s) => s.id === listing.game!.scriptId)?.name ?? listing.game.scriptId;
  if (!state) return `${scriptName} · damaged save`;
  const players = seatedPlayers(state);
  const names = players.slice(0, 3).map((p) => p.name);
  const counted = players.filter((p) => !isTraveller(p)).length;
  return `${scriptName} · ${counted} players${names.length ? ` · ${names.join(', ')}${players.length > 3 ? '…' : ''}` : ''}`;
}
