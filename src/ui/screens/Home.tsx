import { useEffect, useState, type FormEvent } from 'react';
import { useFriends } from '../../app/friends';
import { useGameStore } from '../../app/gameStore';
import { useNavigation } from '../../app/navigation';
import { deleteGame, listGames, type GameListing } from '../../app/persistence/db';
import { SCRIPT_LISTINGS } from '../../data/scripts';
import { replay } from '../../engine/reducer';
import { isTraveller, seatedPlayers } from '../../engine/selectors/players';

export function Home() {
  const navigate = useNavigation((s) => s.navigate);
  const create = useGameStore((s) => s.create);
  const friends = useFriends((s) => s.friends);
  const tonight = friends?.filter((f) => f.active).length ?? 0;

  /** A new game starts with one empty seat per friend playing tonight. */
  const start = (scriptId: string) => {
    const gameId = create(scriptId, [
      { type: 'SeatsArranged', seats: Array.from({ length: tonight }, () => null) },
    ]);
    navigate({ name: 'setup', gameId, step: 'grimoire' });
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

      <FriendsList />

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

      <button onClick={() => navigate({ name: 'about' })}>About</button>
    </main>
  );
}

/** Everyone the Storyteller plays with, and a switch for who's playing tonight. */
function FriendsList() {
  const { friends, load, add, rename, setActive, remove, error } = useFriends();
  const [name, setName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);

  useEffect(() => {
    if (friends === null) void load();
  }, [friends, load]);

  if (friends === null) return null;
  const tonight = friends.filter((f) => f.active).length;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    add(trimmed);
    setName('');
  };

  return (
    <section>
      <div className="row" style={{ marginBottom: 8 }}>
        <h2 className="section-title grow" style={{ margin: 0 }}>
          Players · {tonight} of {friends.length} playing tonight
        </h2>
        {friends.length > 0 && (
          <button
            className="chip"
            onClick={() => friends.forEach((f) => f.active && setActive(f.id, false))}
          >
            Clear
          </button>
        )}
      </div>
      {error && <p className="issue error">Couldn't save your player list: {error}</p>}
      <ul className="list">
        {friends.map((f) => (
          <li key={f.id} className="card friend-row">
            <button
              className="switch"
              role="switch"
              aria-checked={f.active}
              aria-label={`${f.name} is playing tonight`}
              onClick={() => setActive(f.id, !f.active)}
            />
            {editingId === f.id ? (
              <input
                className="text-input grow"
                defaultValue={f.name}
                autoFocus
                aria-label={`Rename ${f.name}`}
                onBlur={(e) => {
                  const next = e.target.value.trim();
                  if (next && next !== f.name) rename(f.id, next);
                  setEditingId(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur();
                  if (e.key === 'Escape') setEditingId(null);
                }}
              />
            ) : (
              <button
                className="grow"
                style={{
                  textAlign: 'left',
                  background: 'none',
                  border: 'none',
                  padding: 8,
                  color: f.active ? 'var(--text)' : 'var(--text-muted)',
                }}
                onClick={() => setEditingId(f.id)}
                aria-label={`Rename ${f.name}`}
              >
                {f.name}
              </button>
            )}
            {confirmRemove === f.id ? (
              <>
                <button onClick={() => setConfirmRemove(null)}>Keep</button>
                <button className="danger-text" onClick={() => remove(f.id)}>
                  Remove
                </button>
              </>
            ) : (
              <button
                className="icon-button danger-text"
                aria-label={`Remove ${f.name} from your list`}
                onClick={() => setConfirmRemove(f.id)}
              >
                ✕
              </button>
            )}
          </li>
        ))}
      </ul>
      <form className="row" onSubmit={submit} style={{ marginTop: 8 }}>
        <input
          className="text-input grow"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Add a player"
          autoCapitalize="words"
          autoComplete="off"
          enterKeyHint="done"
          aria-label="New player's name"
        />
        <button type="submit">Add</button>
      </form>
    </section>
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
        ? { name: 'setup', gameId: id, step: 'grimoire' }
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
