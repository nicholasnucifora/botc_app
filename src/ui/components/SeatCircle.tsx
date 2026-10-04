import { useRef, useState, type PointerEvent, type ReactNode } from 'react';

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
  seats: readonly SeatView[];
  onSeatTap?: (index: number) => void;
  /** Enables dragging one seat onto another to swap them. */
  onSwap?: (from: number, to: number) => void;
  /** Shown in the middle of the circle. */
  children?: ReactNode;
}

const DRAG_THRESHOLD = 10;

interface Drag {
  from: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  active: boolean;
  over: number | null;
}

/**
 * The table as the Storyteller sees it: the Storyteller at the bottom, seat 1 the first seat
 * clockwise from them, going round clockwise. Sizes are percentages of the circle, so it fits
 * any phone without measuring.
 */
export function SeatCircle({ seats, onSeatTap, onSwap, children }: Props) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const n = seats.length;
  // The Storyteller takes one slot at the bottom; seats share the rest evenly.
  const slots = n + 1;
  const tokenPct = slots <= 7 ? 18 : slots <= 10 ? 16 : slots <= 13 ? 14 : slots <= 17 ? 12.5 : 11;
  const radius = 50 - tokenPct / 2 - 5; // leave room for names under the bottom seats
  const position = (slot: number) => {
    const angle = Math.PI / 2 + (slot * 2 * Math.PI) / slots; // slot 0 = bottom, then clockwise
    return { left: `${50 + radius * Math.cos(angle)}%`, top: `${50 + radius * Math.sin(angle)}%` };
  };

  const update = (next: Drag | null) => {
    dragRef.current = next;
    setDrag(next);
  };

  const seatAt = (x: number, y: number): number | null => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-seat-index]');
    return el ? Number(el.dataset.seatIndex) : null;
  };

  const handlers = (index: number) => {
    if (!onSwap) return { onClick: onSeatTap ? () => onSeatTap(index) : undefined };
    return {
      onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
        try {
          // Keeps move/up events coming to this seat while the finger travels over others.
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // No capture available: dragging still works while the pointer stays over the page.
        }
        update({
          from: index,
          startX: e.clientX,
          startY: e.clientY,
          x: e.clientX,
          y: e.clientY,
          active: false,
          over: null,
        });
      },
      onPointerMove: (e: PointerEvent<HTMLButtonElement>) => {
        const d = dragRef.current;
        if (!d) return;
        const moved = Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > DRAG_THRESHOLD;
        if (!d.active && !moved) return;
        update({
          ...d,
          active: true,
          x: e.clientX,
          y: e.clientY,
          over: seatAt(e.clientX, e.clientY),
        });
      },
      onPointerUp: () => {
        const d = dragRef.current;
        update(null);
        if (!d) return;
        if (!d.active) onSeatTap?.(index);
        else if (d.over !== null && d.over !== d.from) onSwap(d.from, d.over);
      },
      onPointerCancel: () => update(null),
      // Keyboard activation (pointer taps are handled on pointer-up above).
      onClick: (e: { detail: number }) => {
        if (e.detail === 0) onSeatTap?.(index);
      },
    };
  };

  const dragged = drag?.active ? seats[drag.from] : undefined;

  return (
    <div className="seat-circle">
      <div className="storyteller-seat" style={position(0)} aria-label="You, the Storyteller">
        You
      </div>
      {seats.map((seat, i) => {
        const label = seat.name
          ? `Seat ${seat.seatNumber}, ${seat.name}${seat.description ? `, ${seat.description}` : ''}`
          : `Seat ${seat.seatNumber}, empty`;
        const isDropTarget = drag?.active && drag.over === i && drag.from !== i;
        return (
          <button
            key={seat.key}
            type="button"
            data-seat-index={i}
            className={`seat${seat.highlight || isDropTarget ? ' highlight' : ''}${drag?.active && drag.from === i ? ' dragging' : ''}`}
            style={{
              ...position(i + 1),
              width: `${tokenPct}%`,
              touchAction: onSwap ? 'none' : undefined,
            }}
            aria-label={label}
            disabled={!onSeatTap && !onSwap}
            {...handlers(i)}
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
      {dragged && drag && (
        <div className="seat-ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true">
          {dragged.token ?? <span className="seat-initial">{dragged.name?.charAt(0) ?? '?'}</span>}
        </div>
      )}
    </div>
  );
}
