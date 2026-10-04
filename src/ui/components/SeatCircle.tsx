import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { storytellerSlotFor } from './seatLayout';

export interface SeatView {
  /** Stable React key (player id, or "empty-<index>"). */
  key: string;
  /** Empty seats have no name. */
  name?: string;
  seatNumber: number;
  /** The token to show. Empty seats show their number; seats without a token show an initial. */
  token?: ReactNode;
  /** A small label on the token, e.g. "DRUNK". */
  badge?: ReactNode;
  highlight?: boolean;
  /** Read out by screen readers, e.g. "Chef". */
  description?: string;
}

interface Props {
  /** Seats clockwise from seat 1 (the first seat clockwise from the Storyteller). */
  seats: readonly SeatView[];
  /** The Storyteller's slot on screen (0 = top, clockwise). Null/undefined: at the bottom. */
  storytellerSlot?: number | null;
  onSeatTap?: (index: number) => void;
  /** Enables dragging one seat onto another. */
  onSeatDrop?: (from: number, to: number) => void;
  /** Enables dragging the Storyteller to another slot. */
  onStorytellerDrop?: (slot: number) => void;
  /** What follows the finger while dragging a seat. */
  dragGhost?: 'token' | 'name';
  /** Shown in the middle of the circle. */
  children?: ReactNode;
}

const DRAG_THRESHOLD = 10;
type Source = { kind: 'seat'; index: number } | { kind: 'storyteller' };

interface Drag {
  source: Source;
  startX: number;
  startY: number;
  x: number;
  y: number;
  active: boolean;
  /** The slot under the finger. */
  over: number | null;
}

/**
 * The table as the Storyteller sees it, with the Storyteller in their own slot. Seat 1 is the
 * first seat clockwise from them. Sizes are percentages of the circle, so it fits any phone.
 */
export function SeatCircle({
  seats,
  storytellerSlot,
  onSeatTap,
  onSeatDrop,
  onStorytellerDrop,
  dragGhost = 'token',
  children,
}: Props) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const n = seats.length;
  const slots = n + 1;
  const st = storytellerSlotFor(n, storytellerSlot);
  const slotOfSeat = (i: number) => (st + 1 + i) % slots;
  const seatOfSlot = (slot: number) => (slot === st ? null : (slot - st - 1 + slots) % slots);

  const tokenPct = slots <= 7 ? 18 : slots <= 10 ? 16 : slots <= 13 ? 14 : slots <= 17 ? 12.5 : 11;
  const radius = 50 - tokenPct / 2 - 5; // leave room for names under the bottom seats
  const position = (slot: number) => {
    const angle = -Math.PI / 2 + (slot * 2 * Math.PI) / slots; // slot 0 at the top, clockwise
    return { left: `${50 + radius * Math.cos(angle)}%`, top: `${50 + radius * Math.sin(angle)}%` };
  };

  const update = (next: Drag | null) => {
    dragRef.current = next;
    setDrag(next);
  };
  const slotAt = (x: number, y: number): number | null => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-slot]');
    return el ? Number(el.dataset.slot) : null;
  };

  const dragHandlers = (source: Source, onTap?: () => void) => ({
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      try {
        // Keeps move/up events coming to this element while the finger travels over others.
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // No capture available: dragging still works while the pointer stays over the page.
      }
      update({
        source,
        startX: e.clientX,
        startY: e.clientY,
        x: e.clientX,
        y: e.clientY,
        active: false,
        over: null,
      });
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const d = dragRef.current;
      if (!d) return;
      const moved = Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > DRAG_THRESHOLD;
      if (!d.active && !moved) return;
      update({
        ...d,
        active: true,
        x: e.clientX,
        y: e.clientY,
        over: slotAt(e.clientX, e.clientY),
      });
    },
    onPointerUp: () => {
      const d = dragRef.current;
      update(null);
      if (!d) return;
      if (!d.active) {
        onTap?.();
        return;
      }
      if (d.over === null) return;
      if (d.source.kind === 'storyteller') {
        if (d.over !== st) onStorytellerDrop?.(d.over);
      } else {
        const to = seatOfSlot(d.over);
        if (to !== null && to !== d.source.index) onSeatDrop?.(d.source.index, to);
      }
    },
    onPointerCancel: () => update(null),
    // Keyboard activation (pointer taps are handled on pointer-up above).
    onClick: (e: { detail: number }) => {
      if (e.detail === 0) onTap?.();
    },
  });

  const draggingSeat = drag?.active && drag.source.kind === 'seat' ? drag.source.index : null;
  const draggingStoryteller = drag?.active && drag.source.kind === 'storyteller';
  const ghostSeat = draggingSeat !== null ? seats[draggingSeat] : undefined;

  return (
    <div className="seat-circle">
      {onStorytellerDrop ? (
        <button
          type="button"
          data-slot={st}
          className={`storyteller-seat draggable${draggingStoryteller ? ' dragging' : ''}`}
          style={{ ...position(st), touchAction: 'none' }}
          aria-label="You, the Storyteller (drag to move)"
          {...dragHandlers({ kind: 'storyteller' })}
        >
          You
        </button>
      ) : (
        <div
          className="storyteller-seat"
          data-slot={st}
          style={position(st)}
          aria-label="You, the Storyteller"
        >
          You
        </div>
      )}
      {seats.map((seat, i) => {
        const slot = slotOfSeat(i);
        const label = seat.name
          ? `Seat ${seat.seatNumber}, ${seat.name}${seat.description ? `, ${seat.description}` : ''}`
          : `Seat ${seat.seatNumber}, empty`;
        const isDropTarget = drag?.active && drag.over === slot && draggingSeat !== i;
        const draggable = Boolean(onSeatDrop);
        return (
          <button
            key={seat.key}
            type="button"
            data-slot={slot}
            className={`seat${seat.highlight || isDropTarget ? ' highlight' : ''}${draggingSeat === i ? ' dragging' : ''}`}
            style={{
              ...position(slot),
              width: `${tokenPct}%`,
              touchAction: draggable ? 'none' : undefined,
            }}
            aria-label={label}
            disabled={!onSeatTap && !draggable}
            {...(draggable
              ? dragHandlers({ kind: 'seat', index: i }, onSeatTap && (() => onSeatTap(i)))
              : { onClick: onSeatTap ? () => onSeatTap(i) : undefined })}
          >
            <span className="seat-token">
              {seat.token ??
                (seat.name ? (
                  <span className="seat-initial">{seat.name.charAt(0).toUpperCase()}</span>
                ) : (
                  <span className="seat-empty">{seat.seatNumber}</span>
                ))}
            </span>
            {seat.badge}
            {seat.name && <span className="seat-name">{seat.name}</span>}
          </button>
        );
      })}
      {children && <div className="seat-circle-center">{children}</div>}
      {drag?.active && (
        <div className="seat-ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true">
          {draggingStoryteller ? (
            <span className="storyteller-seat" style={{ position: 'static', transform: 'none' }}>
              You
            </span>
          ) : dragGhost === 'name' || !ghostSeat?.token ? (
            <span className="ghost-name">{ghostSeat?.name ?? '?'}</span>
          ) : (
            ghostSeat.token
          )}
        </div>
      )}
    </div>
  );
}
