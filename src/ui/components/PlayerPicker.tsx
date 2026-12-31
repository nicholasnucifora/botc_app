import { DayTable } from './DayTable';
import { useRedesign } from '../redesign';
import { usePlayerPhotos } from '../../app/friends';
import type { PlayerState } from '../../engine/model/state';
import { appearsAlive } from '../../engine/selectors/players';
import type { PlayerId } from '../../engine/model/types';
import { SeatCircle } from './SeatCircle';

interface Props {
  players: readonly PlayerState[];
  /** Keeps the circle oriented the way the Storyteller laid it out. */
  storytellerSlot: number | null;
  /** The player holding the phone (labelled "You"). */
  selfId: PlayerId;
  count: number;
  ordered?: boolean;
  allowSelf: boolean;
  /** Who may be chosen (default: anyone). The rest are greyed out. */
  canChoose?: (id: PlayerId) => boolean;
  /** Why some are greyed out, e.g. "Only living players." */
  hint?: string;
  selected: readonly PlayerId[];
  onChange: (selected: PlayerId[]) => void;
  /** Whose name goes in the Storyteller's place: this game's Storyteller. */
  storytellerName: string;
  storytellerPhoto?: string | undefined;
}

/**
 * The player-facing seat picker. Shows only public information: names, seats and who is
 * dead. Never characters. Give it the players as the chooser knows them (`asSeenBy`): at
 * night, nobody has heard yet who died tonight.
 */
export function PlayerPicker({
  players,
  storytellerSlot,
  selfId,
  count,
  ordered,
  allowSelf,
  canChoose = () => true,
  hint,
  selected,
  onChange,
  storytellerName,
  storytellerPhoto,
}: Props) {
  const modern = useRedesign();
  const photos = usePlayerPhotos(players);
  const allowed = (id: PlayerId) => (id !== selfId || allowSelf) && canChoose(id);
  const toggle = (id: PlayerId) => {
    if (!allowed(id)) return;
    if (selected.includes(id)) onChange(selected.filter((s) => s !== id));
    else if (count === 1) onChange([id]);
    // At the limit, the earliest pick makes way for the new one.
    else onChange([...selected, id].slice(-count));
  };

  const seats = players.map((p, i) => ({
    key: p.id,
    name: p.id === selfId && modern ? 'You' : p.id === selfId ? `${p.name} (you)` : p.name,
    seatNumber: i + 1,
    highlight: selected.includes(p.id),
    ...(modern &&
      ordered &&
      selected.includes(p.id) && {
        badge: <span className="pick-number">{selected.indexOf(p.id) + 1}</span>,
      }),
    // The Zombuul after its first death looks dead to everyone.
    dead: !appearsAlive(p),
    disabled: !allowed(p.id),
    ...(photos[p.id] && { photo: photos[p.id] }),
  }));
  const choose = (index: number) => toggle(players[index]!.id);
  return (
    <>
      {modern ? (
        <div className="day-layout night-table">
          <DayTable
            seats={seats}
            storytellerSlot={storytellerSlot}
            storytellerName={storytellerName}
            portrait={
              storytellerPhoto ? <img className="face" alt="" src={storytellerPhoto} /> : undefined
            }
            choose={choose}
          />
        </div>
      ) : (
        <SeatCircle
          storytellerSlot={storytellerSlot}
          seats={seats}
          onSeatTap={choose}
          storytellerName={storytellerName}
        />
      )}
      {(hint || !allowSelf) && (
        <div className="muted" style={{ fontSize: '0.9rem' }}>
          {hint ?? "You can't choose yourself."}
        </div>
      )}
    </>
  );
}
