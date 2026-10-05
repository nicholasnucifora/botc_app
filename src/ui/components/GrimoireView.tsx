import { useState } from 'react';
import { useSettings } from '../../app/settings';
import { getCharacter } from '../../data/characters';
import type { GameState, PlayerState } from '../../engine/model/state';
import type { PlayerId } from '../../engine/model/types';
import { seatedPlayers } from '../../engine/selectors/players';
import { CharacterToken } from './CharacterToken';
import { SeatCircle, type RingTone, type SeatGaps, type SeatView } from './SeatCircle';
import { grimoireSeat } from './grimoireSeat';

export type SeatExtras = Partial<Pick<SeatView, 'highlight' | 'disabled' | 'ring'>>;

export interface LegendItem {
  tone: RingTone;
  label: string;
}

/**
 * The full grimoire, read-only: every character with its reminder tokens (and the red
 * herring), plus the bluffs. Used for the Storyteller's own look and for showing the Spy.
 */
export function GrimoireView({
  state,
  bluffs = 'show',
  onPlayerTap,
  seat,
  gaps,
  legend,
}: {
  state: GameState;
  /**
   * "toggle" hides the bluffs behind a button (only needed if the Demon asks again); "none"
   * leaves them out (e.g. when just picking a player).
   */
  bluffs?: 'show' | 'toggle' | 'none';
  onPlayerTap?: (playerId: PlayerId) => void;
  /** Per-player extras: selected, greyed out (not a valid pick), or pointed out with a colour. */
  seat?: (player: PlayerState) => SeatExtras;
  /** Dotted spaces between seats, for choosing where a new player sits. */
  gaps?: SeatGaps;
  /** What the coloured outlines mean. */
  legend?: ReadonlyArray<LegendItem>;
}) {
  const players = seatedPlayers(state);
  const storytellerName = useSettings((s) => s.storytellerName);
  const [showBluffs, setShowBluffs] = useState(bluffs === 'show');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, width: '100%' }}>
      <SeatCircle
        storytellerSlot={state.storytellerSlot}
        storytellerName={storytellerName}
        seats={players.map((p, i) => ({ ...grimoireSeat(p, i, state), ...seat?.(p) }))}
        {...(onPlayerTap && { onSeatTap: (i: number) => onPlayerTap(players[i]!.id) })}
        {...(gaps && { gaps })}
      />
      {legend && legend.length > 0 && (
        <div className="legend">
          {legend.map((item) => (
            <span key={`${item.tone}-${item.label}`}>
              <i className={`ring-dot ring-${item.tone}`} />
              {item.label}
            </span>
          ))}
        </div>
      )}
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
