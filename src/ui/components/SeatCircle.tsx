import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { getCharacter } from '../../data/characters';
import type { Alignment } from '../../engine/model/types';
import { CharacterToken } from './CharacterToken';
import { storytellerSlotFor } from './seatLayout';

export interface SeatView {
  /** Stable React key (player id, or "empty-<index>"). */
  key: string;
  /** Empty seats have no name. */
  name?: string;
  seatNumber: number;
  /**
   * The token to show. Empty seats show their number; seats without a token show the person's
   * photo, or else their initial.
   */
  token?: ReactNode;
  /** The person's photo (from the friends list), shown when there's no token. */
  photo?: string;
  /** A small label on the token, e.g. "DRUNK". */
  badge?: ReactNode;
  highlight?: boolean;
  /** Dead players get a shroud, like in a physical grimoire. */
  dead?: boolean;
  /** Greyed out and can't be tapped (not a valid pick right now). */
  disabled?: boolean;
  /** A coloured outline pointing the player out (see RingTone). */
  ring?: RingTone;
  /** Read out by screen readers, e.g. "Chef". */
  description?: string;
  /** The character on the token, for under their name (see `showRoles`). */
  role?: { name: string; alignment: Alignment | null };
  /** Reminder tokens on this player, shown towards the middle of the circle. */
  reminders?: ReadonlyArray<{ key: string; label: string; characterId: string }>;
}

/**
 * Why a seat is pointed out: the player being woken ("actor"), or one of the night-brief reasons
 * (Demon, red herring, neighbour, ...). Each has its own colour.
 */
export type RingTone =
  'actor' | 'demon' | 'evil' | 'redherring' | 'neighbour' | 'protected' | 'info';

/** Dotted spaces between seats, for choosing where a new player sits. */
export interface SeatGaps {
  /** Gap k is just before seat k (k = 0: between the Storyteller and seat 1; k = n: last). */
  selected: number | null;
  onPick: (gap: number) => void;
  /** Shown in the chosen gap. */
  label?: string;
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
  /** The Storyteller's name, shown at their place in the circle. */
  storytellerName?: string;
  /** Names each character under its player, as a real token does. Makes the circle taller. */
  showRoles?: boolean;
  /** Shown in the middle of the circle. */
  children?: ReactNode;
  gaps?: SeatGaps;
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
  storytellerName,
  showRoles = false,
  children,
  gaps,
}: Props) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const n = seats.length;
  const slots = n + 1;
  const st = storytellerSlotFor(n, storytellerSlot);
  const slotOfSeat = (i: number) => (st + 1 + i) % slots;
  const seatOfSlot = (slot: number) => (slot === st ? null : (slot - st - 1 + slots) % slots);

  const tokenPct = slots <= 7 ? 18 : slots <= 10 ? 16 : slots <= 13 ? 14 : slots <= 17 ? 12.5 : 11;
  const radius = showRoles ? 38 : 50 - tokenPct / 2 - 5; // room for names under the bottom seats
  // With the characters' names it's an oval, tall enough that the seats down each side fit both
  // names before the next token. Everything's in hundredths of the width, `height` included.
  const names = 11;
  const down = ((tokenPct + names) * slots) / (2 * Math.PI);
  const height = showRoles ? Math.max(100, 2 * down + tokenPct + names) : 100;
  const angleOf = (slot: number) => -Math.PI / 2 + (slot * 2 * Math.PI) / slots; // 0: the top
  const point = (slot: number, r = radius) => {
    const x = 50 + r * Math.cos(angleOf(slot));
    if (!showRoles) return { x, y: 50 + r * Math.sin(angleOf(slot)) };
    const tall = (height - tokenPct - names) / 2;
    const y = tokenPct / 2 + tall * (1 + (r / radius) * Math.sin(angleOf(slot)));
    return { x, y: (y / height) * 100 };
  };
  const position = (slot: number, r = radius) => {
    const { x, y } = point(slot, r);
    return { left: `${x}%`, top: `${y}%` };
  };
  const reminderPct = tokenPct * 0.48;
  const stName = storytellerName?.trim() || 'Storyteller';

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
    <div className="seat-circle" style={{ aspectRatio: 100 / height }}>
      {onStorytellerDrop ? (
        <button
          type="button"
          data-slot={st}
          className={`storyteller-seat draggable${draggingStoryteller ? ' dragging' : ''}`}
          style={{ ...position(st), touchAction: 'none' }}
          aria-label={`${stName}, the Storyteller (drag to move)`}
          {...dragHandlers({ kind: 'storyteller' })}
        >
          {stName}
        </button>
      ) : (
        <div
          className="storyteller-seat"
          data-slot={st}
          style={position(st)}
          aria-label={`${stName}, the Storyteller`}
        >
          {stName}
        </div>
      )}
      {seats.map((seat, i) => {
        const slot = slotOfSeat(i);
        const label = seat.name
          ? `Seat ${seat.seatNumber}, ${seat.name}${seat.description ? `, ${seat.description}` : ''}${seat.dead ? ', dead' : ''}`
          : `Seat ${seat.seatNumber}, empty`;
        const isDropTarget = drag?.active && drag.over === slot && draggingSeat !== i;
        const draggable = Boolean(onSeatDrop);
        const tap = seat.disabled ? undefined : onSeatTap;
        return (
          <button
            key={seat.key}
            type="button"
            data-slot={slot}
            className={`seat${seat.highlight || isDropTarget ? ' highlight' : ''}${draggingSeat === i ? ' dragging' : ''}${seat.dead ? ' dead' : ''}${seat.disabled ? ' disabled' : ''}${seat.ring ? ` ring-${seat.ring}` : ''}`}
            style={{
              ...position(slot),
              width: `${tokenPct}%`,
              touchAction: draggable ? 'none' : undefined,
            }}
            aria-label={label}
            disabled={!tap && !draggable}
            {...(draggable
              ? dragHandlers({ kind: 'seat', index: i }, tap && (() => tap(i)))
              : { onClick: tap ? () => tap(i) : undefined })}
          >
            <span className="seat-token">
              {seat.token ??
                (seat.photo ? (
                  <img className="seat-photo" src={seat.photo} alt="" draggable={false} />
                ) : seat.name ? (
                  <span className="seat-initial">{seat.name.charAt(0).toUpperCase()}</span>
                ) : (
                  <span className="seat-empty">{seat.seatNumber}</span>
                ))}
            </span>
            {seat.dead && <Shroud />}
            {seat.badge}
          </button>
        );
      })}
      {seats.map((seat, i) =>
        (seat.reminders ?? []).map((reminder, k) => {
          // Each reminder sits further towards the middle of the circle.
          // A small gap from the seat token, and room for each label under the reminder.
          const r = radius - tokenPct / 2 - reminderPct / 2 - 1.5 - k * (reminderPct + 4.5);
          const { x, y } = point(slotOfSeat(i), r);
          // The two names under a seat near the top would be in the way: it goes past those.
          const past = showRoles ? Math.max(0, -Math.sin(angleOf(slotOfSeat(i)))) * 8 : 0;
          return (
            <div
              key={`${seat.key}-${reminder.key}`}
              className="reminder-token"
              style={{
                left: `${x}%`,
                top: `${y + (past / height) * 100}%`,
                width: `${reminderPct}%`,
              }}
              title={`${reminder.label} (${getCharacter(reminder.characterId).name})`}
            >
              <CharacterToken character={getCharacter(reminder.characterId)} size="100%" />
              <span className="reminder-label">{reminder.label}</span>
            </div>
          );
        }),
      )}
      {seats.map((seat, i) => {
        if (!seat.name) return null;
        const { x, y } = point(slotOfSeat(i));
        return (
          <span
            key={`${seat.key}-name`}
            className={`seat-label${seat.highlight ? ' selected' : ''}${seat.disabled ? ' disabled' : ''}`}
            style={{ left: `${x}%`, top: `${y + (tokenPct / 2 / height) * 100}%` }}
            onClick={!onSeatDrop && onSeatTap && !seat.disabled ? () => onSeatTap(i) : undefined}
          >
            {seat.name}
          </span>
        );
      })}
      {showRoles &&
        seats.map((seat, i) => {
          if (!seat.role) return null;
          const { x, y } = point(slotOfSeat(i));
          return (
            <span
              key={`${seat.key}-role`}
              className={`seat-role ${seat.role.alignment ?? ''}`}
              style={{ left: `${x}%`, top: `${y + (tokenPct / 2 / height) * 100}%` }}
            >
              {seat.role.name}
            </span>
          );
        })}
      {gaps &&
        Array.from({ length: n + 1 }, (_, k) => {
          // Halfway between the seat before and the seat after (the Storyteller at either end),
          // a little inside the ring so it doesn't sit on anyone's name.
          const before = k === 0 ? st : slotOfSeat(k - 1);
          const chosen = gaps.selected === k;
          const size = chosen ? tokenPct * 0.85 : tokenPct * 0.45;
          const { x, y } = point(before + 0.5, radius - tokenPct * 0.85);
          return (
            <button
              key={`gap-${k}`}
              type="button"
              className={`seat-gap${chosen ? ' chosen' : ''}`}
              style={{ left: `${x}%`, top: `${y}%`, width: `${size}%` }}
              aria-label={`Sit here: ${k === 0 ? 'first seat after the Storyteller' : `after seat ${k}`}`}
              aria-pressed={chosen}
              onClick={() => gaps.onPick(k)}
            >
              {chosen && gaps.label ? <span className="gap-label">{gaps.label}</span> : '+'}
            </button>
          );
        })}
      {children && <div className="seat-circle-center">{children}</div>}
      {drag?.active && (
        <div className="seat-ghost" style={{ left: drag.x, top: drag.y }} aria-hidden="true">
          {draggingStoryteller ? (
            <span className="storyteller-seat" style={{ position: 'static', transform: 'none' }}>
              {stName}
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

/**
 * The shroud laid over a dead player's token, like in a physical grimoire: a dark banner
 * hanging from the top (the token underneath is greyed out too).
 */
export function Shroud() {
  return (
    <svg className="seat-shroud" viewBox="0 0 40 64" aria-hidden="true">
      <path d="M4 0 H36 V58 L20 46 L4 58 Z" />
      <path d="M13 14 L27 28 M27 14 L13 28" className="seat-shroud-mark" />
    </svg>
  );
}
