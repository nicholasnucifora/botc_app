import { getCharacter } from '../../data/characters';
import type { GameState } from '../../engine/model/state';
import { playerLabel, seatedPlayers } from '../../engine/selectors/players';
import { reminderActive } from '../../engine/selectors/status';
import { CharacterToken } from './CharacterToken';
import { SeatCircle } from './SeatCircle';
import { grimoireSeat } from './grimoireSeat';

/**
 * The full grimoire, read-only: every character, reminder token, the red herring and the
 * bluffs. Used for the Storyteller's own look and for showing the Spy.
 */
export function GrimoireView({ state }: { state: GameState }) {
  const players = seatedPlayers(state);
  const reminders = state.reminders.filter((r) => reminderActive(state, r));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, width: '100%' }}>
      <SeatCircle
        storytellerSlot={state.storytellerSlot}
        seats={players.map((p, i) => {
          const seat = grimoireSeat(p, i);
          return {
            ...seat,
            ...(!p.alive && { badge: <span className="seat-badge evil">DEAD</span> }),
          };
        })}
      />
      <ul className="list" style={{ textAlign: 'left' }}>
        {reminders.map((r) => (
          <li key={r.id} className="card" style={{ padding: '8px 12px' }}>
            <strong>{r.label}</strong> on {playerLabel(state, r.playerId)}
            <span className="muted"> ({getCharacter(r.sourceCharacterId).name})</span>
          </li>
        ))}
        {state.redHerringId && (
          <li className="card" style={{ padding: '8px 12px' }}>
            <strong>Red herring</strong> on {playerLabel(state, state.redHerringId)}
            <span className="muted"> (Fortune Teller)</span>
          </li>
        )}
      </ul>
      {state.bluffs.length > 0 && (
        <div>
          <div className="section-title">Demon bluffs</div>
          <div className="row" style={{ justifyContent: 'center' }}>
            {state.bluffs.map((id) => (
              <CharacterToken key={id} character={getCharacter(id)} size={52} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
