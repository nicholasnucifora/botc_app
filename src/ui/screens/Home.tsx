import { useEffect, useState } from 'react';
import { useGameStore } from '../../app/gameStore';
import { useNavigation } from '../../app/navigation';
import { deleteGame, listGames, type GameListing } from '../../app/persistence/db';
import { SCRIPT_LISTINGS } from '../../data/scripts';
import { replay } from '../../engine/reducer';
import { isTraveller, seatedPlayers } from '../../engine/selectors/players';

export function Home() {
  const navigate = useNavigation((s) => s.navigate);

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

      <section>
        <h2 className="section-title">New game</h2>
        <ul className="list">
          {SCRIPT_LISTINGS.map((listing) => (
            <li key={listing.id}>
              {listing.status === 'ready' ? (
                <button
                  className="list-button"
                  onClick={() => navigate({ name: 'script', scriptId: listing.id })}
                >
                  <span>{listing.name}</span>
                  <span aria-hidden="true">›</span>
                </button>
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

      <button onClick={() => navigate({ name: 'about' })}>About</button>
    </main>
  );
}

function SavedGames() {
  const navigate = useNavigation((s) => s.navigate);
  const open = useGameStore((s) => s.open);
  const openGameId = useGameStore((s) => s.game?.id);
  const close = useGameStore((s) => s.close);
  const [games, setGames] = useState<GameListing[] | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void listGames().then((list) => !cancelled && setGames(list));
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
        ? { name: 'setup', gameId: id, step: 'characters' }
        : { name: 'game', gameId: id },
    );
  };

  const remove = async (id: string) => {
    await deleteGame(id);
    if (openGameId === id) close();
    setGames((list) => list?.filter((g) => g.id !== id) ?? null);
    setConfirmDelete(null);
  };

  return (
    <section>
      <h2 className="section-title">Saved games</h2>
      <ul className="list">
        {games.map((listing) => (
          <li key={listing.id} className="card" style={{ padding: 12 }}>
            <div className="row">
              <div className="grow">
                <div style={{ fontWeight: 600 }}>{describe(listing)}</div>
                <div className="muted" style={{ fontSize: '0.85rem' }}>
                  {phaseLabel(listing)} · {new Date(listing.updatedAt).toLocaleString()}
                </div>
              </div>
              {listing.game && <button onClick={() => void resume(listing.id)}>Continue</button>}
            </div>
            {confirmDelete === listing.id ? (
              <div className="row" style={{ marginTop: 8 }}>
                <span className="grow danger-text">Delete this game for good?</span>
                <button onClick={() => setConfirmDelete(null)}>Keep</button>
                <button className="danger-text" onClick={() => void remove(listing.id)}>
                  Delete
                </button>
              </div>
            ) : (
              <button
                className="danger-text"
                style={{ marginTop: 8, minHeight: 36, padding: '4px 10px', fontSize: '0.85rem' }}
                onClick={() => setConfirmDelete(listing.id)}
              >
                Delete
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function phaseLabel(listing: GameListing): string {
  if (!listing.game) return 'Unknown';
  try {
    const { phase } = replay(listing.game.events.map((e) => e.event));
    return phase.kind === 'setup'
      ? 'Setup'
      : phase.kind === 'night'
        ? `Night ${phase.night}`
        : `Day ${phase.day}`;
  } catch {
    return 'Unknown';
  }
}

function describe(listing: GameListing): string {
  if (!listing.game) return `Unreadable saved game (${listing.error ?? 'unknown error'})`;
  const scriptName =
    SCRIPT_LISTINGS.find((s) => s.id === listing.game!.scriptId)?.name ?? listing.game.scriptId;
  try {
    const state = replay(listing.game.events.map((e) => e.event));
    const players = seatedPlayers(state);
    const names = players.slice(0, 3).map((p) => p.name);
    const counted = players.filter((p) => !isTraveller(p)).length;
    return `${scriptName} · ${counted} players${names.length ? ` · ${names.join(', ')}${players.length > 3 ? '…' : ''}` : ''}`;
  } catch {
    return `${scriptName} · damaged save`;
  }
}
