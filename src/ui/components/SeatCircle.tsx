import type { CSSProperties, ReactNode } from 'react';
import { getCharacter } from '../../data/characters';
import type { Alignment } from '../../engine/model/types';
import { Icon } from './LineIcon';
import { ReminderTokens } from './ReminderTokens';
import { markText, splitMarks, radialMarks, ribbonText } from './reminderLayout';
import { CharacterToken } from './CharacterToken';
import { useDragAndDrop } from '../hooks/useDragAndDrop';
import { circleLayout, nameRoom, storytellerSlotFor } from './seatLayout';

/** A reminder token, e.g. "Poisoned" from the Poisoner. */
export interface SeatReminder {
  key: string;
  iconOnly?: boolean;
  poison?: boolean;
  label: string;
  characterId: string;
}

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
  /** Public voting token during nominations. Omit outside the day circle. */
  voteToken?: boolean;
  /** Greyed out and can't be tapped (not a valid pick right now). */
  disabled?: boolean;
  /** A coloured outline pointing the player out (see RingTone). */
  ring?: RingTone;
  /** Read out by screen readers, e.g. "Chef". */
  description?: string;
  /** The character on the token, for under their name (see `showRoles`). */
  role?: { name: string; alignment: Alignment | null };
  /** Reminder tokens on this player, shown towards the middle of the circle. */
  reminders?: readonly SeatReminder[];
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
  /** The setup circle shows the host at the same scale as a player, even without a photo. */
  setupHost?: { photo: string | null } | undefined;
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
  /**
   * Names each character under its player, as a real token does. Makes the circle taller, and
   * leaves no room for reminders: whoever shows it lists them.
   */
  showRoles?: boolean;
  /** Reserve space below each token for a tappable name on crowded public pickers. */
  spaceForNames?: boolean;
  compactReminders?: boolean;
  /** Shown in the middle of the circle. */
  children?: ReactNode;
  gaps?: SeatGaps;
}

/** What's being dragged. */
type Source = { kind: 'seat'; index: number } | { kind: 'storyteller' };

/**
 * The table as the Storyteller sees it, with the Storyteller in their own slot. Seat 1 is the
 * first seat clockwise from them. Sizes are percentages of the circle, so it fits any phone.
 */
export function SeatCircle({
  seats,
  setupHost,
  storytellerSlot,
  onSeatTap,
  onSeatDrop,
  onStorytellerDrop,
  dragGhost = 'token',
  storytellerName,
  showRoles = false,
  spaceForNames = !!setupHost,
  compactReminders = false,
  children,
  gaps,
}: Props) {
  const n = seats.length;
  const slots = n + 1;
  const st = storytellerSlotFor(n, storytellerSlot);
  const slotOfSeat = (i: number) => (st + 1 + i) % slots;
  const seatOfSlot = (slot: number) => (slot === st ? null : (slot - st - 1 + slots) % slots);

  const layout = circleLayout(slots, showRoles, spaceForNames, !!setupHost);
  const { token: tokenPct, radius, height } = layout;
  /** A slot's place, or a point nearer the centre or further down than it. */
  const position = (slot: number, r = radius, below = 0) => {
    const { x, y } = layout.point(slot, r);
    return { left: `${x}%`, top: `${((y + below) / height) * 100}%` };
  };
  /** Under a token, and with both names, how much room this one has (see .with-roles). */
  const under = (slot: number, name: 'player' | 'character') => {
    const place = position(slot, radius, tokenPct / 2);
    if (!showRoles && !spaceForNames) return place;
    const { left, right } = nameRoom(layout, slot, name);
    return {
      ...place,
      '--x': `${layout.point(slot).x}cqw`,
      '--left': `${left}cqw`,
      '--right': `${right}cqw`,
    } as CSSProperties;
  };
  const reminderPct = tokenPct * 0.48;
  const stName = storytellerName?.trim() || 'Storyteller';

  const host = setupHost ? (
    <span className="setup-host">
      {setupHost.photo ? (
        <img src={setupHost.photo} alt="" draggable={false} />
      ) : (
        storytellerName?.trim().charAt(0).toUpperCase() || <Icon name="book" />
      )}
      {storytellerName?.trim() && (
        <i className="host-book">
          <Icon name="book" size={15} />
        </i>
      )}
      <span title={stName}>{stName}</span>
    </span>
  ) : (
    stName
  );
  const hostStyle = { ...position(st), ...(setupHost && { width: `${tokenPct}%` }) };

  const { drag, handlers: dragHandlers } = useDragAndDrop<Source, number>({
    // The slot under the finger.
    targetAt: (x, y) => {
      const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-slot]');
      return el ? Number(el.dataset.slot) : null;
    },
    onDrop: (source, slot) => {
      if (source.kind === 'storyteller') {
        if (slot !== st) onStorytellerDrop?.(slot);
        return;
      }
      const to = seatOfSlot(slot);
      if (to !== null && to !== source.index) onSeatDrop?.(source.index, to);
    },
  });

  const draggingSeat = drag?.source.kind === 'seat' ? drag.source.index : null;
  const draggingStoryteller = drag?.source.kind === 'storyteller';
  const ghostSeat = draggingSeat !== null ? seats[draggingSeat] : undefined;

  return (
    <div
      className={`seat-circle${showRoles ? ' with-roles' : spaceForNames ? ' spaced-names' : ''}`}
      style={{ aspectRatio: 100 / height }}
    >
      {onStorytellerDrop ? (
        <button
          type="button"
          data-slot={st}
          className={`storyteller-seat draggable${draggingStoryteller ? ' dragging' : ''}`}
          style={{ ...hostStyle, touchAction: 'none' }}
          aria-label={`${stName}, the Storyteller (drag to move)`}
          {...dragHandlers({ kind: 'storyteller' })}
        >
          {host}
        </button>
      ) : (
        <div
          className="storyteller-seat"
          data-slot={st}
          style={hostStyle}
          aria-label={`${stName}, the Storyteller`}
        >
          {host}
        </div>
      )}
      {seats.map((seat, i) => {
        const slot = slotOfSeat(i);
        const label = seat.name
          ? `Seat ${seat.seatNumber}, ${seat.name}${seat.description ? `, ${seat.description}` : ''}${seat.dead ? ', dead' : ''}`
          : `Seat ${seat.seatNumber}, empty`;
        const { ribbon, tokens, poisoned } = splitMarks(seat.reminders);
        const radial = !compactReminders && !showRoles ? radialMarks(seat.reminders) : [];
        const rim = compactReminders
          ? tokens
          : !showRoles
            ? seat.reminders?.slice(radial.length)
            : undefined;
        const isDropTarget = drag?.over === slot && draggingSeat !== i;
        const draggable = Boolean(onSeatDrop);
        const tap = seat.disabled ? undefined : onSeatTap;
        return (
          <button
            key={seat.key}
            data-motion={'face-' + seat.key}
            type="button"
            data-slot={slot}
            className={`seat${seat.highlight || isDropTarget ? ' highlight' : ''}${draggingSeat === i ? ' dragging' : ''}${seat.dead ? ' dead' : ''}${seat.disabled ? ' disabled' : ''}${seat.ring ? ` ring-${seat.ring}` : ''}`}
            style={{
              ...position(slot),
              width: `${tokenPct}%`,
              touchAction: draggable ? 'none' : undefined,
            }}
            aria-label={[
              label,
              seat.voteToken === undefined
                ? ''
                : seat.voteToken
                  ? 'dead vote available'
                  : 'dead vote used',
              ...(seat.reminders?.map(markText) ?? []),
            ]
              .filter(Boolean)
              .join(', ')}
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
            {seat.voteToken !== undefined && (
              <span
                className={`vote-token${seat.voteToken ? ' available' : ''}`}
                aria-hidden="true"
              />
            )}
            {seat.badge}
            {!!rim?.length && <ReminderTokens marks={rim} vote={seat.voteToken !== undefined} />}
            {compactReminders && ribbon && (
              <span
                className="seat-ribbon"
                data-label={ribbon.label}
                data-poison={poisoned || undefined}
                title={seat.reminders?.map(markText).join(', ')}
              >
                {ribbonText(ribbon.label, seats.length)}
              </span>
            )}
          </button>
        );
      })}
      {!showRoles &&
        !compactReminders &&
        seats.map((seat, i) =>
          radialMarks(seat.reminders).map((reminder, k) => {
            // Each reminder sits further towards the middle of the circle.
            // A small gap from the seat token, and room for each label under the reminder.
            const r = radius - tokenPct / 2 - reminderPct / 2 - 1.5 - k * (reminderPct + 4.5);
            // At the very top that's where the player's own name is, so they start below it.
            const past = 6 * Math.max(0, (50 - layout.point(slotOfSeat(i)).y) / radius) ** 3;
            return (
              <div
                key={`${seat.key}-${reminder.key}`}
                className="reminder-token"
                style={{ ...position(slotOfSeat(i), r, past), width: `${reminderPct}%` }}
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
        return (
          <span
            key={`${seat.key}-name`}
            data-motion={'name-' + seat.key}
            className={`seat-label${seat.highlight ? ' selected' : ''}${seat.disabled ? ' disabled' : ''}`}
            style={under(slotOfSeat(i), 'player')}
            {...(setupHost && onSeatDrop && !seat.disabled
              ? {
                  'data-slot': slotOfSeat(i),
                  ...dragHandlers({ kind: 'seat', index: i }, () => onSeatTap?.(i)),
                }
              : {
                  onClick:
                    !onSeatDrop && onSeatTap && !seat.disabled ? () => onSeatTap(i) : undefined,
                })}
          >
            {seat.name}
          </span>
        );
      })}
      {showRoles &&
        seats.map((seat, i) => {
          if (!seat.role) return null;
          return (
            <span
              key={`${seat.key}-role`}
              className={`seat-role ${seat.role.alignment ?? ''}`}
              style={under(slotOfSeat(i), 'character')}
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
          return (
            <button
              key={`gap-${k}`}
              type="button"
              className={`seat-gap${chosen ? ' chosen' : ''}`}
              style={{ ...position(before + 0.5, radius - tokenPct * 0.85), width: `${size}%` }}
              aria-label={`Sit here: ${k === 0 ? 'first seat after the Storyteller' : `after seat ${k}`}`}
              aria-pressed={chosen}
              onClick={() => gaps.onPick(k)}
            >
              {chosen && gaps.label ? <span className="gap-label">{gaps.label}</span> : '+'}
            </button>
          );
        })}
      {children && <div className="seat-circle-center">{children}</div>}
      {drag && (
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
