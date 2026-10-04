import type { PlayerState } from '../../engine/model/state';
import type { PlayerId } from '../../engine/model/types';
import { SeatCircle } from './SeatCircle';

interface Props {
  players: readonly PlayerState[];
  /** Keeps the circle oriented the way the Storyteller laid it out. */
  storytellerSlot: number | null;
  /** The player holding the phone (labelled "You"). */
  selfId: PlayerId;
  count: number;
  allowSelf: boolean;
  selected: readonly PlayerId[];
  onChange: (selected: PlayerId[]) => void;
}

/**
 * The player-facing seat picker. Shows only public information: names, seats and who is
 * dead. Never characters.
 */
export function PlayerPicker({
  players,
  storytellerSlot,
  selfId,
  count,
  allowSelf,
  selected,
  onChange,
}: Props) {
  const toggle = (id: PlayerId) => {
    if (id === selfId && !allowSelf) return;
    if (selected.includes(id)) onChange(selected.filter((s) => s !== id));
    else if (count === 1) onChange([id]);
    // At the limit, the earliest pick makes way for the new one.
    else onChange([...selected, id].slice(-count));
  };

  return (
    <>
      <SeatCircle
        storytellerSlot={storytellerSlot}
        seats={players.map((p, i) => ({
          key: p.id,
          name: p.id === selfId ? `${p.name} (you)` : p.name,
          seatNumber: i + 1,
          highlight: selected.includes(p.id),
          ...(!p.alive && { badge: <span className="seat-badge evil">DEAD</span> }),
        }))}
        onSeatTap={(index) => toggle(players[index]!.id)}
      />
      <div className="chip-row" style={{ justifyContent: 'center' }}>
        {players.map((p) => {
          const isSelected = selected.includes(p.id);
          const blocked = p.id === selfId && !allowSelf;
          return (
            <button
              key={p.id}
              className={`chip${isSelected ? ' selected' : ''}`}
              aria-pressed={isSelected}
              onClick={() => toggle(p.id)}
              style={{ opacity: blocked ? 0.35 : 1, fontSize: '1.05rem', minHeight: 48 }}
            >
              {p.name}
              {!p.alive && ' (dead)'}
            </button>
          );
        })}
      </div>
    </>
  );
}
