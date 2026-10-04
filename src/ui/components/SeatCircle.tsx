import type { ReactNode } from 'react';

export interface SeatView {
  id: string;
  name: string;
  seatNumber: number;
  /** The token to show, or nothing for an empty seat (shows the seat number). */
  token?: ReactNode;
  /** A small label on the token, e.g. "DRUNK". */
  badge?: ReactNode;
  highlight?: boolean;
  /** Read out by screen readers, e.g. "Chef". */
  description?: string;
}

interface Props {
  seats: readonly SeatView[];
  onSeatTap?: (id: string) => void;
  /** Shown in the middle of the circle. */
  children?: ReactNode;
}

/**
 * Players laid out like the grimoire: seat 1 at the top, going clockwise. Sizes are
 * percentages of the circle, so it fits any phone width without measuring.
 */
export function SeatCircle({ seats, onSeatTap, children }: Props) {
  const n = seats.length;
  const tokenPct = n <= 6 ? 19 : n <= 9 ? 16.5 : n <= 12 ? 14.5 : n <= 16 ? 12.5 : 11;
  const radius = 50 - tokenPct / 2 - 5; // leave room for the name under the bottom seat

  return (
    <div className="seat-circle">
      {seats.map((seat, i) => {
        const angle = -Math.PI / 2 + (i * 2 * Math.PI) / n;
        const label = `Seat ${seat.seatNumber}, ${seat.name || 'unnamed'}${seat.description ? `, ${seat.description}` : ''}`;
        return (
          <button
            key={seat.id}
            type="button"
            className={`seat${seat.highlight ? ' highlight' : ''}`}
            style={{
              left: `${50 + radius * Math.cos(angle)}%`,
              top: `${50 + radius * Math.sin(angle)}%`,
              width: `${tokenPct}%`,
            }}
            aria-label={label}
            onClick={onSeatTap ? () => onSeatTap(seat.id) : undefined}
            disabled={!onSeatTap}
          >
            <span className="seat-token">
              {seat.token ?? <span className="seat-empty">{seat.seatNumber}</span>}
            </span>
            {seat.badge}
            <span className="seat-name">{seat.name}</span>
          </button>
        );
      })}
      {children && <div className="seat-circle-center">{children}</div>}
    </div>
  );
}
