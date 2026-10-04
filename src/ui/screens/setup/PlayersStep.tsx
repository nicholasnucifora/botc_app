import { useRef, useState, type FormEvent } from 'react';
import { newId } from '../../../app/ids';
import { seatedPlayers } from '../../../engine/selectors/players';
import { MAX_PLAYERS, MAX_TRAVELLERS } from '../../../engine/setup/counts';
import { IssueList } from '../../components/IssueList';
import { SeatCircle } from '../../components/SeatCircle';
import { useSetup } from './useSetup';

const MAX_SEATS = MAX_PLAYERS + MAX_TRAVELLERS;

export function PlayersStep() {
  const { state, issues, dispatch } = useSetup();
  const players = seatedPlayers(state);
  const [name, setName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const add = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || players.length >= MAX_SEATS) return;
    dispatch({ type: 'PlayerSeated', playerId: newId(), name: trimmed, seatIndex: players.length });
    setName('');
    inputRef.current?.focus();
  };

  const rename = (playerId: string, value: string) => {
    setEditingId(null);
    const trimmed = value.trim();
    if (trimmed && trimmed !== state.players[playerId]?.name) {
      dispatch({ type: 'PlayerRenamed', playerId, name: trimmed });
    }
  };

  return (
    <>
      <p className="muted" style={{ margin: 0 }}>
        Add everyone <strong>clockwise</strong>, starting with anyone. Seat 1 sits at the top of the
        circle. Travellers are added here too.
      </p>

      {players.length < MAX_SEATS ? (
        <form className="row" onSubmit={add}>
          <input
            ref={inputRef}
            className="text-input grow"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={`Seat ${players.length + 1} name`}
            enterKeyHint="next"
            autoFocus={players.length === 0}
            autoCapitalize="words"
            autoComplete="off"
            aria-label="Player name"
          />
          <button type="submit" className="primary">
            Add
          </button>
        </form>
      ) : (
        <p className="card muted" style={{ margin: 0 }}>
          {MAX_SEATS} seats is the maximum (15 players + 5 Travellers).
        </p>
      )}

      {players.length > 0 && (
        <ol className="list">
          {players.map((p, i) => (
            <li key={p.id} className="row card" style={{ padding: '6px 6px 6px 14px' }}>
              <span className="muted" style={{ width: 22 }}>
                {i + 1}
              </span>
              {editingId === p.id ? (
                <input
                  className="text-input grow"
                  defaultValue={p.name}
                  autoFocus
                  enterKeyHint="done"
                  aria-label={`Rename seat ${i + 1}`}
                  onBlur={(e) => rename(p.id, e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur();
                    if (e.key === 'Escape') setEditingId(null);
                  }}
                />
              ) : (
                <button
                  className="grow"
                  style={{ textAlign: 'left', background: 'none', border: 'none', padding: 8 }}
                  onClick={() => setEditingId(p.id)}
                  aria-label={`Rename ${p.name}`}
                >
                  {p.name}
                </button>
              )}
              <button
                className="icon-button"
                aria-label={`Move ${p.name} up`}
                disabled={i === 0}
                style={{ opacity: i === 0 ? 0.3 : 1 }}
                onClick={() => dispatch({ type: 'PlayerMoved', playerId: p.id, seatIndex: i - 1 })}
              >
                ↑
              </button>
              <button
                className="icon-button"
                aria-label={`Move ${p.name} down`}
                disabled={i === players.length - 1}
                style={{ opacity: i === players.length - 1 ? 0.3 : 1 }}
                onClick={() => dispatch({ type: 'PlayerMoved', playerId: p.id, seatIndex: i + 1 })}
              >
                ↓
              </button>
              <button
                className="icon-button danger-text"
                aria-label={`Remove ${p.name}`}
                onClick={() => dispatch({ type: 'PlayerRemoved', playerId: p.id })}
              >
                ✕
              </button>
            </li>
          ))}
        </ol>
      )}

      <IssueList issues={issues.filter((i) => i.section === 'players' && players.length > 0)} />

      {players.length >= 2 && (
        <SeatCircle seats={players.map((p, i) => ({ id: p.id, name: p.name, seatNumber: i + 1 }))}>
          <span>{players.length} seated</span>
          <span>clockwise from the top</span>
        </SeatCircle>
      )}
    </>
  );
}
