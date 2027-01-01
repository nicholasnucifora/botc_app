import type { ReactNode } from 'react';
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
  /** Ordered attacks show all the picks inside the circle until confirmed. */
  order?: ReactNode;
  /** Only on the real Demon's phone, independent of their own selections. */
  lunaticPicks?: readonly PlayerId[];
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
  order,
  lunaticPicks = [],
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
  const allowed = (id: PlayerId) =>
    (id !== selfId || allowSelf) &&
    canChoose(id) &&
    (!order || selected.length < count || selected.includes(id));
  const toggle = (id: PlayerId) => {
    if (!allowed(id)) return;
    if (selected.includes(id)) onChange(selected.filter((s) => s !== id));
    else if (count === 1) onChange([id]);
    // At the limit, the earliest pick makes way for the new one.
    else onChange([...selected, id].slice(-count));
  };

  const seats = players.map((p, i) => {
    const number = order && selected.includes(p.id) ? selected.indexOf(p.id) + 1 : null;
    const marked = lunaticPicks.includes(p.id);
    return {
      key: p.id,
      name: p.id === selfId && modern ? 'You' : p.id === selfId ? `${p.name} (you)` : p.name,
      seatNumber: i + 1,
      highlight: selected.includes(p.id),
      description: [number && `pick ${number} of ${count}`, marked && 'chosen by the Lunatic']
        .filter(Boolean)
        .join(', '),
      badge: (
        <>
          {number && <span className="pick-number">{number}</span>}
          {marked && (
            <span className="lunatic-ribbon" aria-hidden="true">
              ☾ Pick
            </span>
          )}
        </>
      ),
      // The Zombuul after its first death looks dead to everyone.
      dead: !appearsAlive(p),
      disabled: !allowed(p.id),
      ...(photos[p.id] && { photo: photos[p.id] }),
    };
  });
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
          >
            {order}
          </DayTable>
        </div>
      ) : (
        <SeatCircle
          spaceForNames={players.length >= 8}
          storytellerSlot={storytellerSlot}
          seats={seats}
          onSeatTap={choose}
          storytellerName={storytellerName}
        >
          {order}
        </SeatCircle>
      )}
      {(hint || !allowSelf) && (
        <div className="muted" style={{ fontSize: '0.9rem' }}>
          {hint ?? "You can't choose yourself."}
        </div>
      )}
    </>
  );
}
