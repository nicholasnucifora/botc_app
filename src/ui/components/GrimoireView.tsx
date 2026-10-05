import { useState } from 'react';
import { useSettings } from '../../app/settings';
import { getCharacter } from '../../data/characters';
import type { GameState } from '../../engine/model/state';
import type { PlayerId } from '../../engine/model/types';
import { seatedPlayers } from '../../engine/selectors/players';
import { CharacterToken } from './CharacterToken';
import { SeatCircle } from './SeatCircle';
import { grimoireSeat } from './grimoireSeat';

/**
 * The full grimoire, read-only: every character with its reminder tokens (and the red
 * herring), plus the bluffs. Used for the Storyteller's own look and for showing the Spy.
 */
export function GrimoireView({
  state,
  bluffs = 'show',
  onPlayerTap,
  selectedId,
}: {
  state: GameState;
  /**
   * "toggle" hides the bluffs behind a button (only needed if the Demon asks again); "none"
   * leaves them out (e.g. when just picking a player).
   */
  bluffs?: 'show' | 'toggle' | 'none';
  onPlayerTap?: (playerId: PlayerId) => void;
  selectedId?: PlayerId | null;
}) {
  const players = seatedPlayers(state);
  const storytellerName = useSettings((s) => s.storytellerName);
  const [showBluffs, setShowBluffs] = useState(bluffs === 'show');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, width: '100%' }}>
      <SeatCircle
        storytellerSlot={state.storytellerSlot}
        storytellerName={storytellerName}
        seats={players.map((p, i) => ({
          ...grimoireSeat(p, i, state),
          highlight: p.id === selectedId,
        }))}
        {...(onPlayerTap && { onSeatTap: (i: number) => onPlayerTap(players[i]!.id) })}
      />
      {state.bluffs.length > 0 && bluffs === 'toggle' && (
        <button onClick={() => setShowBluffs((v) => !v)}>
          {showBluffs ? 'Hide Demon bluffs' : 'Show Demon bluffs (if the Demon asks)'}
        </button>
      )}
      {state.bluffs.length > 0 && showBluffs && (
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
